import { load } from "cheerio/slim";
import type { Choice, LookupResult } from "./providers.js";

const canonical = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
const text = (s: string) => s.replace(/\s+/g, " ").trim();
const names = (values: string[], max = 300) =>
  [...new Set(values.map(text).filter((s) => s && s.length <= max))].slice(
    0,
    100,
  );
const detailPath = /^\/v\/[a-z\d]+\/?$/i;
const loginPath = /^\/login\/?$/;

export const javdbSessionMessages = {
  authenticated: "JavDB 已确认当前 Cookie 对应登录会话。",
  login_required: "JavDB 登录已失效，请在系统状态更新 Cookie。",
  blocked: "JavDB 拒绝请求或要求网站验证，请检查来源连接。",
  rate_limited: "JavDB 请求过于频繁，请稍后重试。",
  unavailable: "无法连接 JavDB，请检查后台网络后再试。",
  unrecognized: "JavDB 返回的页面无法确认登录状态，请稍后再试。",
} as const;
export type JavdbCheckState = keyof typeof javdbSessionMessages;
export class JavdbAccessError extends Error {
  constructor(readonly state: Exclude<JavdbCheckState, "authenticated">) {
    super(javdbSessionMessages[state]);
  }
}

function checkPage(html: string) {
  if (
    /<title[^>]*>[^<]*(just a moment|access denied|captcha|驗證|security check)/i.test(
      html,
    )
  )
    throw new JavdbAccessError("blocked");
}
function hasPageAction(
  $: ReturnType<typeof load>,
  base: URL,
  selector: string,
  attribute: "href" | "action",
  path: RegExp,
) {
  return $(selector)
    .toArray()
    .some((element) => {
      const target = $(element).attr(attribute);
      const url = target && URL.parse(target, base);
      return url && url.origin === base.origin && path.test(url.pathname);
    });
}
function hasLoginForm($: ReturnType<typeof load>, base: URL) {
  return hasPageAction(
    $,
    base,
    "form:has(input[type=password])",
    "action",
    loginPath,
  );
}
export function parseSearch(html: string, base: URL): Choice[] {
  checkPage(html);
  const $ = load(html);
  if (
    !$(".movie-list").length &&
    !$(".empty-message,.no-result,.no-results").length
  ) {
    if (hasLoginForm($, base)) throw new JavdbAccessError("login_required");
    throw Error("JavDB 搜索结构无法识别，可能需要登录或页面已变更。");
  }
  const found = new Map<string, Choice>();
  $(".movie-list a[href]").each((_, el) => {
    const a = $(el),
      identifier = text(a.find(".video-title strong").first().text()),
      href = a.attr("href");
    if (!identifier || !href) return;
    const url = new URL(href, base);
    if (url.origin !== base.origin || !detailPath.test(url.pathname)) return;
    url.search = "";
    url.hash = "";
    found.set(url.href, {
      identifier,
      title: text(a.find(".video-title").text()).slice(0, 1000) || identifier,
      url: url.href,
    });
  });
  return [...found.values()].slice(0, 30);
}
export function parseDetail(html: string, url: URL) {
  checkPage(html);
  const $ = load(html);
  const rows = $(".movie-panel-info .panel-block");
  if (!rows.length) {
    if (hasLoginForm($, url)) throw new JavdbAccessError("login_required");
    throw Error("JavDB 未返回详情资料面板，请检查页面或登录状态。");
  }
  const values = new Map<string, string>(),
    links = new Map<string, string[]>();
  const references: NonNullable<
    import("./providers.js").Candidate["references"]
  > = [];
  const kinds: Record<string, (typeof references)[number]["kind"]> = {
    演員: "actors",
    演员: "actors",
    系列: "series",
    類別: "tags",
    类别: "tags",
    分類: "tags",
    導演: "directors",
    导演: "directors",
    片商: "studios",
    發行: "studios",
    发行: "studios",
  };
  rows.each((_, n) => {
    const name = text($(n).children("strong").first().text()).replace(
        /[:：]\s*$/,
        "",
      ),
      v = $(n).children("span.value,span").first();
    values.set(name, text(v.text()));
    const kind = kinds[name];
    const a = kind === "actors" ? v.find('a[href*="/actors/"]') : v.find("a");
    if (kind)
      a.each((_, el) => {
        const href = $(el).attr("href"),
          label = text($(el).text());
        if (!href || !label) return;
        const dest = URL.parse(href, url);
        if (
          dest?.origin === url.origin &&
          !dest.username &&
          !dest.password &&
          references.length < 300
        )
          references.push({ kind, name: label, url: dest.href });
      });
    links.set(name, a.map((_, el) => $(el).text()).get());
  });
  const v = (...keys: string[]) =>
    keys.map((k) => values.get(k)).find(Boolean) || "";
  const l = (...keys: string[]) =>
    names(keys.flatMap((k) => links.get(k) ?? []));
  const identifier = v("番號", "番号", "識別碼");
  const title = text(
    $(".current-title").first().text() ||
      $("h2.title,h1.title")
        .first()
        .clone()
        .find("button,a")
        .remove()
        .end()
        .text(),
  )
    .split(/顯示原標題|显示原标题/)[0]
    ?.trim();
  if (!identifier || !title) throw Error("JavDB 详情缺少可识别的标题或编号。");
  const rawDate = v("日期", "發行日期", "发行日期").replaceAll("/", "-");
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(rawDate) &&
    !Number.isNaN(Date.parse(rawDate)) &&
    new Date(rawDate).toISOString().slice(0, 10) === rawDate
      ? rawDate
      : null;
  const cover =
    $(".video-cover").first().attr("src") ||
    $(".video-cover").first().attr("data-src");
  return {
    coverUrl: cover ? (URL.parse(cover, url)?.href ?? null) : null,
    candidate: {
      title: title.slice(0, 1000),
      identifier: identifier.slice(0, 160),
      url: url.href,
      references,
      previews: [
        ...new Set(
          $(".preview-images .tile-item[href]")
            .map((_, el) => URL.parse($(el).attr("href")!, url))
            .get()
            .filter(
              (x) => x.protocol === "https:" && !x.username && !x.password,
            )
            .map((x) => x.href),
        ),
      ].slice(0, 60),
      releaseDate: day,
      summary:
        text(
          $(".video-description,.movie-summary,[itemprop=description]")
            .first()
            .text(),
        ).slice(0, 50000) || null,
      actors: l("演員", "演员"),
      directors: l("導演", "导演"),
      series: l("系列"),
      tags: names(l("類別", "类别", "分類"), 120),
      studios: l("片商", "發行", "发行"),
      supportsChinese: /中文字幕|中文翻譯|中文翻译/.test(
        $(".message-body").text(),
      )
        ? true
        : null,
    },
  };
}

async function readURL(
  url: URL,
  allow: (url: URL) => boolean,
  headers: Record<string, string>,
  limit: number,
  redirects = 0,
  signal = AbortSignal.timeout(18000),
): Promise<{ body: Buffer; url: URL }> {
  if (!allow(url) || redirects > 3) throw Error("资料源返回了未配置的地址。");
  const r = await fetch(url, {
    headers,
    redirect: "manual",
    signal,
  }).catch((error: unknown) => {
    if (error instanceof Error && error.name === "TimeoutError") throw error;
    throw new JavdbAccessError("unavailable");
  });
  if (r.status >= 300 && r.status < 400 && r.headers.has("location")) {
    await r.body?.cancel();
    return readURL(
      new URL(r.headers.get("location")!, url),
      allow,
      headers,
      limit,
      redirects + 1,
      signal,
    );
  }
  if (!r.ok || !r.body) {
    await r.body?.cancel();
    if (r.status === 401) throw new JavdbAccessError("login_required");
    if (r.status === 403) throw new JavdbAccessError("blocked");
    if (r.status === 429) throw new JavdbAccessError("rate_limited");
    throw Error("JavDB 请求失败（HTTP " + r.status + "）。");
  }
  const reader = r.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw Error("来源响应超出大小限制。");
    }
    chunks.push(value);
  }
  return { body: Buffer.concat(chunks), url };
}

export function javdbProvider(
  base = new URL(process.env.VIDEO_X_JAVDB_BASE_URL || "https://javdb.com"),
) {
  const allowed = (url: URL) =>
    url.protocol === "https:" &&
    url.origin === base.origin &&
    !url.username &&
    !url.password;
  const imageAllowed = (url: URL) =>
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    (!url.port || url.port === "443") &&
    (url.origin === base.origin ||
      /^(?:[a-z0-9-]+\.)*jdbstatic\.com$/i.test(url.hostname) ||
      (process.env.VIDEO_X_JAVDB_IMAGE_HOSTS ?? "")
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean)
        .includes(url.hostname));
  const downloadImage = async (url: string, deadline?: AbortSignal) => {
    const timeout = AbortSignal.timeout(18000);
    return (
      await readURL(
        new URL(url),
        imageAllowed,
        { accept: "image/jpeg,image/png" },
        6 * 1024 * 1024,
        0,
        deadline ? AbortSignal.any([deadline, timeout]) : timeout,
      )
    ).body;
  };
  const page = async (url: URL, cookie: string | undefined) => {
    const headers: Record<string, string> = {
      accept: "text/html",
      "accept-language": "zh-TW,zh;q=0.8",
    };
    if (cookie) headers.cookie = cookie;
    const result = await readURL(url, allowed, headers, 3 * 1024 * 1024);
    const html = result.body.toString("utf8");
    checkPage(html);
    if (loginPath.test(result.url.pathname))
      throw new JavdbAccessError("login_required");
    return html;
  };
  const detailUrl = (input: string) => {
    const url = URL.parse(input.trim());
    if (!url || !allowed(url) || !detailPath.test(url.pathname)) return null;
    url.search = "";
    url.hash = "";
    return url;
  };
  return {
    code: "javdb",
    detailUrl,
    name: "JavDB",
    downloadPreview: downloadImage,
    origin: base.origin,
    loginUrl: new URL("/login", base.origin).href,
    async checkSession(cookie: string): Promise<JavdbCheckState> {
      try {
        const $ = load(await page(new URL("/", base), cookie));
        if (hasPageAction($, base, "a[href]", "href", /^\/logout\/?$/))
          return "authenticated";
        if (
          hasLoginForm($, base) ||
          hasPageAction($, base, "a[href]", "href", loginPath)
        )
          return "login_required";
        return "unrecognized";
      } catch (error) {
        return error instanceof JavdbAccessError ? error.state : "unavailable";
      }
    },
    async lookup(query: string, cookie?: string): Promise<LookupResult> {
      const input = query.trim();
      let url: URL, selected: Choice | undefined;
      if (/^https?:/i.test(input)) {
        const detail = detailUrl(input);
        if (!detail) throw Error("请填写当前 JavDB 站点的 /v/ 详情页地址。");
        url = detail;
      } else {
        url = new URL("/search", base);
        url.searchParams.set("q", input);
        url.searchParams.set("f", "all");
        const choices = parseSearch(await page(url, cookie), base);
        const exact = choices.filter(
          (o) => canonical(o.identifier) === canonical(input),
        );
        if (exact.length !== 1) {
          if (!choices.length) throw Error("没有找到匹配的影片。");
          return { choices };
        }
        selected = exact[0];
        url = new URL(selected!.url);
      }
      const { candidate, coverUrl } = parseDetail(await page(url, cookie), url);
      if (
        selected &&
        canonical(selected.identifier) !== canonical(candidate.identifier)
      )
        throw Error("搜索编号与详情页编号不一致，请手动选择详情页。");
      if (!coverUrl) return { candidate };
      try {
        return {
          candidate,
          cover: await downloadImage(coverUrl),
        };
      } catch {
        return { candidate, warning: "封面读取失败，其余返回字段可核对。" };
      }
    },
  };
}
export const javdb = javdbProvider();
