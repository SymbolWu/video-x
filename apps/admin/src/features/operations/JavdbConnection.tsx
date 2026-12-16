import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Alert, Tag, Field, Input, Modal } from "@video-x/glass-ui";

const sessionKey = ["operations", "javdb-session"];
const labels: Record<Schemas["JavdbSessionStatus"]["state"], string> = {
  unconfigured: "未配置 Cookie",
  unchecked: "待检测",
  authenticated: "已登录",
  login_required: "需要重新登录",
  blocked: "访问受限",
  rate_limited: "请求过于频繁",
  unavailable: "连接失败",
  unrecognized: "未能确认登录",
  credential_unavailable: "无法读取 Cookie",
};

export function JavdbConnection() {
  const cache = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: () => unwrap(api.GET("/api/sources/javdb/session")),
    refetchOnWindowFocus: false,
    refetchInterval: (query) =>
      query.state.data?.credential === "saved" ? 15000 : false,
  });
  const session = query.data;
  async function check() {
    setChecking(true);
    setError("");
    try {
      await cache.cancelQueries({ queryKey: sessionKey });
      cache.setQueryData(
        sessionKey,
        await unwrap(api.POST("/api/sources/javdb/session/check")),
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "请求失败，请重试");
    } finally {
      setChecking(false);
    }
  }
  const tone =
    session?.state === "authenticated"
      ? "success"
      : session?.state === "unchecked"
        ? "neutral"
        : "warning";
  return (
    <>
      <div className="sys-line sys-source">
        <div>
          <strong>JavDB 登录</strong>
          <p role="status">
            <Tag variant="status" tone={tone} dot>
              {session
                ? labels[session.state]
                : query.isError
                  ? "状态读取失败"
                  : "正在读取"}
            </Tag>
            {session?.checkedAt && (
              <>
                {" "}
                · 最近检测 {new Date(session.checkedAt).toLocaleString("zh-CN")}
              </>
            )}
          </p>
          {session?.credential === "environment" && (
            <p>使用部署配置中的 Cookie。</p>
          )}
          {session && !session.canSave && (
            <p>配置服务端加密密钥后可在此更新 Cookie。</p>
          )}
        </div>
        {session && (
          <div className="sys-source-actions">
            <Button
              size="sm"
              loading={checking}
              disabled={
                session.credential === "none" ||
                session.state === "credential_unavailable"
              }
              onClick={() => void check()}
            >
              {checking ? "检测中" : "检测登录"}
            </Button>
            <Button
              size="sm"
              disabled={checking || !session.canSave}
              onClick={() => {
                setError("");
                setEditing(true);
              }}
            >
              {session.credential === "none" ? "配置 Cookie" : "更新 Cookie"}
            </Button>
          </div>
        )}
      </div>
      {(error || query.error) && (
        <Alert tone="danger">{error || query.error?.message}</Alert>
      )}
      {editing && session && (
        <CookieDialog
          loginUrl={session.loginUrl}
          close={() => setEditing(false)}
          saved={(result) => {
            cache.setQueryData(sessionKey, result);
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

function CookieDialog({
  loginUrl,
  close,
  saved,
}: {
  loginUrl: string;
  close: () => void;
  saved: (result: Schemas["JavdbSessionStatus"]) => void;
}) {
  const cache = useQueryClient();
  const [cookie, setCookie] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    if (busy || !cookie.trim()) return;
    setBusy(true);
    setError("");
    try {
      await cache.cancelQueries({ queryKey: sessionKey });
      const result = await unwrap(
        api.PUT("/api/sources/javdb/session", { body: { cookie } }),
      );
      saved(result);
    } catch (error) {
      setError(error instanceof Error ? error.message : "请求失败，请重试");
      setBusy(false);
    }
  }
  return (
    <Modal
      title="配置 JavDB Cookie"
      open
      width={480}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form
        className="sys-source-form glass-ui-controls"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field
          label="JavDB Cookie"
          htmlFor="javdb-cookie"
          hint="登录后打开浏览器的「网络」面板，刷新 JavDB 页面，从该站点的请求标头复制整行 Cookie。"
        >
          <Input
            id="javdb-cookie"
            type="password"
            autoComplete="off"
            required
            disabled={busy}
            maxLength={8192}
            value={cookie}
            onChange={(event) => setCookie(event.target.value)}
          />
        </Field>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="sys-source-footer">
          <Button
            size="sm"
            variant="ghost"
            href={loginUrl}
            target="_blank"
            rel="noreferrer"
          >
            打开 JavDB 登录
          </Button>
          <div className="sys-source-actions">
            <Button variant="ghost" disabled={busy} onClick={close}>
              取消
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={busy}
              disabled={!cookie.trim()}
            >
              {busy ? "验证中" : "验证并保存"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
