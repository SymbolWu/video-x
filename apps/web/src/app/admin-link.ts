export function adminHref() {
  if (!import.meta.env.DEV) return "/manage/";
  const url = new URL("/", window.location.href);
  url.port = url.port === "5280" ? "5281" : "5181";
  return url.href;
}
