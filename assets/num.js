/* Sumpan 算盤：數字欄位共用解析（全站中文頁）。
 * 全形轉半形；去掉千分位、空白、元、NT$；支援「2萬」「2.5萬」「2萬5000」「2萬5」(=25,000)「3千」「3千5」(=3,500)「3k」。
 * 看不懂回傳 0，SumpanNum.bad() 讓欄位當場提示，不默默當 0。 */
(function (root) {
  "use strict";
  function norm(s) {
    return String(s == null ? "" : s).replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/　/g, " ").replace(/[,，、\s元圓]|NT\$?|\$/gi, "");
  }
  function parse(s) {
    s = norm(s);
    var w = /^(\d+(?:\.\d+)?)萬(\d+)千$/.exec(s);   // 2萬5千、12萬3千
    if (w) return Number(w[1]) * 10000 + Number(w[2]) * 1000;
    var m = /^(\d*\.\d+|\d+\.?)(萬|千|k)?(\d+)?$/i.exec(s);   // 也接受 .5、5.
    if (!m || (m[3] && !m[2])) return 0;
    var unit = m[2] === "萬" ? 10000 : m[2] ? 1000 : 1, v = Number(m[1]) * unit;
    if (m[3]) v += m[3].length === 1 ? Number(m[3]) * unit / 10 : Number(m[3]);   // 2萬5＝25,000；3千5＝3,500
    v = Math.round(v * 100) / 100;
    return isFinite(v) && v > 0 ? v : 0;
  }
  function bad(s) { var t = norm(s); return t !== "" && !/^0+(\.0+)?$/.test(t) && parse(s) === 0; }
  var api = { parse: parse, bad: bad };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SumpanNum = api;
  if (typeof document === "undefined") return;
  // 文字型數字欄：看不懂就標紅並提示；離開欄位時把「2萬」「全形」整理成標準寫法
  function mark(inp) {
    if (!inp.id) inp.id = "num" + (++seq);   // 清單裡沒有 id 的金額欄也要能提示
    var b = bad(inp.value), id = inp.id + "-bad", tip = document.getElementById(id);
    if (b) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid");
    if (b && !tip && id) {
      tip = document.createElement("small"); tip.id = id; tip.className = "num-bad"; tip.setAttribute("role", "alert");
      tip.textContent = "看不懂這個數字，請填數字，例如 20000 或 2萬。";
      inp.insertAdjacentElement("afterend", tip); inp.setAttribute("aria-describedby", id);
    }
    if (tip) tip.hidden = !b;
  }
  var seq = 0;
  function isNum(el) { return el && el.tagName === "INPUT" && el.type === "text" && /^(numeric|decimal)$/.test(el.getAttribute("inputmode") || el.inputMode || ""); }
  document.addEventListener("input", function (e) { if (isNum(e.target)) mark(e.target); }, true);
  document.addEventListener("blur", function (e) {
    var el = e.target; if (!isNum(el) || bad(el.value)) return;
    var t = norm(el.value); if (t === "" || /^\d+(\.\d+)?$/.test(t) || el.getAttribute("inputmode") === "decimal") return;   // 已是純數字就不動，保留使用者的千分位
    var v = parse(el.value); if (v) { el.value = v.toLocaleString("zh-TW", { maximumFractionDigits: 2 }); el.dispatchEvent(new Event("input", { bubbles: true })); }
  }, true);
  // 家庭人數防呆（股利、勞退頁共用 #n、#n70、#kids 與 name="married"）：
  // 選「有配偶」時人數合計至少 2（自動補，取消時退回）；人數合計至少 1；子女不超過可扶養人數
  document.addEventListener("DOMContentLoaded", function () {
    var n = document.getElementById("n"), n70 = document.getElementById("n70"), kids = document.getElementById("kids");
    var radios = document.querySelectorAll('input[name="married"]');
    if (!n || !n70 || !kids || !radios.length) return;
    var bumped = 0;
    function val(el) { return Math.max(0, Math.floor(parse(el.value))); }
    function set(el, v) { if (String(el.value) === String(v)) return; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }
    function married() { var x = document.querySelector('input[name="married"]:checked'); return !!x && x.value === "1"; }
    function fix() {
      var adults = married() ? 2 : 1, a = val(n), b = val(n70);
      if (a + b < adults) { bumped += adults - a - b; a = adults - b; set(n, a); }
      var cap = Math.max(0, a + Math.min(b, adults) - adults);
      if (val(kids) > cap) set(kids, cap);
    }
    [].forEach.call(radios, function (r) { r.addEventListener("change", function () {
      if (!married() && bumped) { var a = val(n), back = Math.min(bumped, Math.max(0, a + val(n70) - 1)); bumped = 0; if (back) set(n, a - back); }
      fix();
    }); });
    [n, n70, kids].forEach(function (el) { el.addEventListener("change", fix); el.addEventListener("input", function (e) { if (el === n && e.isTrusted) bumped = 0; }); });
    fix();
  });
})(this);
