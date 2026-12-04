/* Sumpan 算盤：完整版授權碼解鎖（RQ-06 第 3 節；G1 規格 §1.3 U-01～U-13）
 * - 授權碼只存在這台裝置的瀏覽器（localStorage），不放網址、不送統計。
 * - 驗證：送授權碼到本站驗證服務（Cloudflare Worker），服務向 Gumroad 確認；不送任何試算數字。
 * - 驗證成功時服務回傳完整版計算程式，頁面以內嵌 <script> 執行（CSP 只放行該程式的 sha256 雜湊）。
 * 用法：<script src="/assets/unlock.js" data-product="p1" data-tool="dividend-tax"></script>
 *       頁面提供 #unlock-form（input#unlock-key、button）、#unlock-msg、#unlock-remove；解鎖後觸發 document 事件 sumpan-paid。 */
(function () {
  "use strict";
  var me = document.currentScript, PRODUCT = me && me.getAttribute("data-product"), TOOL = me && me.getAttribute("data-tool");
  var API = "https://sumpan-unlock.getsumpan.workers.dev/unlock";
  if (PRODUCT !== "p1" && PRODUCT !== "p2") return;
  var SKEY = "sumpan.license." + PRODUCT;
  var MSG = {
    invalid: "授權碼不正確，請從 Gumroad 收據信複製後再貼一次。",
    refunded: "這組授權碼已退款或取消，無法使用。",
    devices: "這組授權碼已在 3 台裝置使用。請來信 getsumpan@gmail.com，我們協助處理。",
    rate: "嘗試太多次，請 1 分鐘後再試。",
    upstream: "驗證服務暫時無法使用，可先用 Excel 完整版（在 Gumroad 收據信裡下載）。",
    load: "完整版程式載入失敗，請重新整理頁面；仍不行可先用 Excel 完整版。",
    empty: "請貼上授權碼。",
    checking: "驗證中…",
    ok: "已解鎖完整版。資料只在你的手機計算，不會上傳。"
  };
  function store(v) { try { if (v) localStorage.setItem(SKEY, JSON.stringify(v)); else localStorage.removeItem(SKEY); } catch (e) { /* 私密瀏覽等情況：本次有效，下次要重貼 */ } }
  function load() { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { return null; } }
  function $(id) { return document.getElementById(id); }
  function say(code, isErr) {
    var el = $("unlock-msg"); if (!el) return;
    el.textContent = MSG[code] || MSG.upstream; el.classList.toggle("err", !!isErr);
    if (code === "devices") {   // 信箱做成連結（DS-001 6.4）
      var m = MSG.devices.split("getsumpan@gmail.com"), a = document.createElement("a");
      a.href = "mailto:getsumpan@gmail.com"; a.textContent = "getsumpan@gmail.com";
      el.textContent = m[0]; el.appendChild(a); el.appendChild(document.createTextNode(m[1]));
    }
  }
  function ping(path) {   // 解鎖成功統計：固定網址、不帶授權碼；請勿追蹤時不記（同 usage.js）
    if (!TOOL || navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true) return;
    var f = document.createElement("iframe"); f.src = "/used/" + TOOL + "-" + path + "/"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:absolute;width:1px;height:1px;border:0;left:-9999px;top:0;visibility:hidden"; document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 15000);
  }
  function inject(code) {
    var s = document.createElement("script"); s.textContent = code; document.head.appendChild(s);
    return !!(window.SumpanPaid && window.SumpanPaid[PRODUCT]);   // CSP 擋下或版本不同步時為 false（U-12）
  }
  function verify(key, first) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 10000);
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product: PRODUCT, key: key, first: first }),
      signal: ctl ? ctl.signal : undefined, credentials: "omit", referrerPolicy: "strict-origin" })
      .then(function (r) { return r.json(); }, function () { return { ok: false, code: "upstream" }; })
      .then(function (j) { if (t) clearTimeout(t); return j || { ok: false, code: "upstream" }; }, function () { return { ok: false, code: "upstream" }; });
  }
  function setState(on) {
    document.documentElement.classList.toggle("paid", on);
    var rm = $("unlock-remove"); if (rm) rm.hidden = !on;
    var fm = $("unlock-form"); if (fm) fm.hidden = on;
  }
  function done(j, fromUser) {
    if (!j.ok) return false;
    if (!inject(j.module)) { say("load", true); return false; }
    setState(true); say("ok"); if (fromUser) ping("unlock");
    return true;
  }
  // 開頁自動重驗（U-03）；退款或無效時清掉本機授權碼
  var saved = load();
  if (saved && saved.key) {
    say("checking");
    verify(saved.key, false).then(function (j) {
      if (done(j, false)) return;
      if (j.code === "invalid" || j.code === "refunded") { store(null); setState(false); }
      say(j.ok ? "load" : (MSG[j.code] ? j.code : "upstream"), true);
    });
  }
  document.addEventListener("submit", function (e) {
    if (!e.target || e.target.id !== "unlock-form") return;
    e.preventDefault();
    var inp = $("unlock-key"), key = (inp && inp.value || "").trim();
    if (!key) { say("empty", true); return; }
    var btn = e.target.querySelector("button"); if (btn) btn.disabled = true;
    say("checking");
    verify(key, true).then(function (j) {
      if (btn) btn.disabled = false;
      if (j.ok) { store({ key: key }); if (inp) inp.value = ""; }
      if (!done(j, true)) say(j.ok ? "load" : j.code, true);
    });
  }, true);
  document.addEventListener("click", function (e) {   // U-09 在此裝置移除授權碼
    if (!e.target || !e.target.closest || !e.target.closest("#unlock-remove")) return;
    store(null); location.reload();
  });
})();
