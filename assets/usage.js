/* 工具使用次數（匿名）：使用者第一次動手操作工具後，載入一次本站固定網址 /used/<工具>/（隱藏的 iframe），
 * 讓 Cloudflare 匿名流量統計把它算成一次瀏覽。只記「有用過」這件事：網址固定、不帶任何輸入的數字或文字，
 * 每次開頁最多記一次；瀏覽器開了「請勿追蹤」(DNT／GPC) 就不記。 */
(function () {
  "use strict";
  var me = document.currentScript, tool = me && me.getAttribute("data-tool");
  if (!tool || !/^[a-z0-9-]+$/.test(tool)) return;
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true) return;
  var done = false, timer = null;
  function send() {
    if (done) return; done = true;
    var f = document.createElement("iframe");
    f.src = me.src.replace(/assets\/usage\.js(\?.*)?$/, "used/" + tool + "/");
    f.title = ""; f.tabIndex = -1; f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:absolute;width:1px;height:1px;border:0;left:-9999px;top:0;visibility:hidden";
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 15000);
  }
  // 真的有人操作（不是程式自動填入）才算；等 1.5 秒，避免只是點一下欄位就算
  function hit(e) { if (done || !e.isTrusted) return; clearTimeout(timer); timer = setTimeout(send, 1500); }
  ["input", "change"].forEach(function (t) { document.addEventListener(t, hit, true); });
  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("#parse,#tpl-trip,#tpl-care,#adds button")) hit(e);
  }, true);
})();
