// 在样式生效前设置主题，避免刷新时先闪一下默认色。
// ?theme=amber 可以直接用链接预览某套主色（不写入 localStorage）。
(function () {
  var ids = /^(rose|amber|coral|jade|azure|violet)$/;
  var id = "rose";
  try {
    var saved = localStorage.getItem("vx-theme");
    if (saved && ids.test(saved)) id = saved;
  } catch (e) {
    /* 隐私模式 */
  }
  try {
    var q = new URLSearchParams(location.search).get("theme");
    if (q && ids.test(q)) id = q;
  } catch (e) {
    /* 老浏览器 */
  }
  document.documentElement.dataset.theme = id;
})();
