import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Static } from "@sinclair/typebox";
import type { JavdbSessionStatus } from "@video-x/contracts";
import { AppError, Database, sql } from "../../platform/db.js";
import {
  javdb,
  JavdbAccessError,
  javdbSessionMessages,
  type JavdbCheckState,
} from "./javdb.js";

type Status = Static<typeof JavdbSessionStatus>;
type SavedSession = {
  sealed: string;
  state: JavdbCheckState;
  checkedAt: string;
};
const credentialUnavailable =
  "当前环境无法读取已保存的 JavDB Cookie，请检查加密密钥或重新保存 Cookie。";

function cookieValue(input: string) {
  const cookie = input.trim().replace(/^cookie:[ \t]*/i, "");
  const pair =
    /^[!#$%&'*+\-.^_`|~\w]+=("[\x21-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]*"|[\x21-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]*)$/;
  if (
    !/^[\x20-\x7e]+$/.test(cookie) ||
    !cookie.split(";").every((item) => pair.test(item.trim()))
  )
    throw new AppError(
      400,
      "INVALID_JAVDB_COOKIE",
      "请粘贴一整行 JavDB 请求 Cookie，格式为 name=value; name=value。",
    );
  return cookie;
}

export class JavdbSession {
  constructor(
    private readonly db: Database,
    private readonly provider = javdb,
  ) {}

  private key() {
    const value = process.env.VIDEO_X_SOURCE_SECRET_KEY ?? "";
    return /^[a-f0-9]{64}$/i.test(value) ? Buffer.from(value, "hex") : null;
  }

  private async credential() {
    const [saved] = await this.db.query<SavedSession>(
      sql`SELECT sealed,state,checked_at AS "checkedAt" FROM video_x.javdb_sessions WHERE origin=${this.provider.origin}`,
    );
    const key = this.key();
    if (!saved) {
      const cookie = process.env.VIDEO_X_JAVDB_COOKIE || undefined;
      return {
        cookie,
        saved,
        status: this.describe(
          cookie ? "unchecked" : "unconfigured",
          cookie ? "environment" : "none",
        ),
      };
    }
    let cookie: string | undefined;
    try {
      if (key) {
        const [nonce, tag, encrypted] = saved.sealed.split(".");
        const cipher = createDecipheriv(
          "aes-256-gcm",
          key,
          Buffer.from(nonce!, "base64url"),
        );
        cipher.setAAD(Buffer.from(this.provider.origin));
        cipher.setAuthTag(Buffer.from(tag!, "base64url"));
        cookie = Buffer.concat([
          cipher.update(Buffer.from(encrypted!, "base64url")),
          cipher.final(),
        ]).toString("utf8");
      }
    } catch {
      // A database restore in another environment cannot use its saved credential.
    }
    if (cookie)
      return {
        cookie,
        saved,
        status: this.describe(saved.state, "saved", new Date(saved.checkedAt)),
      };
    return {
      cookie: undefined,
      saved,
      status: this.describe("credential_unavailable", "saved"),
    };
  }

  private describe(
    state: Status["state"],
    credential: Status["credential"],
    checkedAt?: Date,
  ): Status {
    return {
      state,
      credential,
      checkedAt: checkedAt?.toISOString() ?? null,
      loginUrl: this.provider.loginUrl,
      canSave: !!this.key(),
    };
  }

  async status() {
    return (await this.credential()).status;
  }

  private async record(
    saved: SavedSession,
    state: JavdbCheckState,
    checkedAt: Date,
  ) {
    const [updated] = await this.db.query(
      sql`UPDATE video_x.javdb_sessions SET state=${state},checked_at=${checkedAt}
        WHERE origin=${this.provider.origin} AND sealed=${saved.sealed} AND checked_at<=${checkedAt}
        RETURNING state`,
    );
    return !!updated;
  }

  async check() {
    const { cookie, saved, status } = await this.credential();
    if (!cookie) return status;
    const checkedAt = new Date();
    const state = await this.provider.checkSession(cookie);
    if (saved && !(await this.record(saved, state, checkedAt)))
      return this.status();
    return this.describe(state, status.credential, checkedAt);
  }

  async save(input: string) {
    const key = this.key();
    if (!key)
      throw new AppError(
        409,
        "SOURCE_SECRET_KEY_MISSING",
        "请先为当前环境配置 JavDB Cookie 加密密钥。",
      );
    const cookie = cookieValue(input);
    const state = await this.provider.checkSession(cookie);
    if (state !== "authenticated")
      throw new AppError(
        409,
        "JAVDB_COOKIE_UNVERIFIED",
        javdbSessionMessages[state],
      );
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(Buffer.from(this.provider.origin));
    const encrypted = Buffer.concat([
      cipher.update(cookie, "utf8"),
      cipher.final(),
    ]);
    const sealed = [nonce, cipher.getAuthTag(), encrypted]
      .map((value) => value.toString("base64url"))
      .join(".");
    const checkedAt = new Date();
    await this.db.query(
      sql`INSERT INTO video_x.javdb_sessions(origin,sealed,state,checked_at)
        VALUES(${this.provider.origin},${sealed},${state},${checkedAt})
        ON CONFLICT(origin) DO UPDATE SET sealed=excluded.sealed,state=excluded.state,checked_at=excluded.checked_at`,
    );
    return this.describe(state, "saved", checkedAt);
  }

  async lookup(query: string) {
    const { cookie, saved, status } = await this.credential();
    if (status.state === "credential_unavailable")
      throw Error(credentialUnavailable);
    const checkedAt = new Date();
    try {
      return await this.provider.lookup(query, cookie);
    } catch (error) {
      if (saved && error instanceof JavdbAccessError)
        await this.record(saved, error.state, checkedAt);
      throw error;
    }
  }
}
