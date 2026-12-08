/**
 * 观看端地址。开发时管理端和观看端分别跑在 5181 / 5180（或 5281 / 5280），
 * 生产环境由同一个服务托管在根路径。
 */
export function viewerBase() {
  return import.meta.env.DEV
    ? location.protocol +
        "//" +
        location.hostname +
        ":" +
        (location.port === "5281" ? "5280" : "5180")
    : "";
}

export function viewerFilmHref(id: string) {
  return viewerBase() + "/#/film/" + id;
}
