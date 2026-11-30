/* 問答式精靈：一次一題，可跳過不適用的題目，也可一次展開全部。 */
window.SumpanWizard = function (opt) {
  "use strict";
  var wiz = document.getElementById("wiz");
  if (!document.getElementById("next")) {   // 簡化版：題目直接顯示，填了就即時重算
    var qs0 = [].slice.call(wiz.querySelectorAll(".q"));
    var upd = function () { qs0.forEach(function (q) { q.hidden = !!(opt.skip && opt.skip(q.dataset.q)); }); };
    ["input", "change"].forEach(function (t) { wiz.addEventListener(t, function () { if (opt.change) opt.change(); upd(); }); });
    upd(); return { refresh: upd };
  }
  var qs = [].slice.call(wiz.querySelectorAll(".q"));
  var back = document.getElementById("back"), next = document.getElementById("next"), i = 0, all = false;
  function active() { return qs.filter(function (q) { return !(opt.skip && opt.skip(q.dataset.q)); }); }
  function show() {
    var a = active(); if (i >= a.length) i = a.length - 1;
    qs.forEach(function (q) { q.hidden = !all && q !== a[i]; if (all && opt.skip && opt.skip(q.dataset.q)) q.hidden = true; });
    document.getElementById("prog").textContent = all ? "全部題目" : "第 " + (i + 1) + " / " + a.length + " 題";
    document.getElementById("bar").style.width = (all ? 100 : (i + 1) / a.length * 100) + "%";
    back.hidden = all || i === 0;
    next.hidden = all;
    next.textContent = i === a.length - 1 ? "看結果" : "下一題";
  }
  back.addEventListener("click", function () { if (i > 0) i--; show(); });
  next.addEventListener("click", function () {
    var a = active();
    if (i < a.length - 1) { i++; show(); var f = a[i].querySelector("input,select,button"); if (f) f.focus({ preventScroll: true }); }
    else { var r = document.querySelector(".result"); r.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  document.getElementById("showall").addEventListener("click", function (e) {
    e.preventDefault(); all = !all; wiz.classList.toggle("all", all);
    this.textContent = all ? "改回一題一題" : "一次看全部題目"; show();
  });
  wiz.addEventListener("input", function () { if (opt.change) opt.change(); show(); });
  wiz.addEventListener("change", function () { if (opt.change) opt.change(); show(); });
  show();
  return { refresh: show };
};
window.SumpanFmt = {
  parse: function (s) { return window.SumpanNum.parse(s); },
  money: function (n) { return "NT$" + Math.round(n).toLocaleString("zh-TW"); },
  num: function (n) { return Math.round(n).toLocaleString("zh-TW"); },
  store: function (key, val) {
    try { if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null"); localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { return null; }
  },
  copy: function (text, msgEl) {
    function ok() { msgEl.textContent = "已複製。到 AI 對話框貼上就可以問。"; }
    function fail() { msgEl.textContent = "瀏覽器不允許自動複製，請手動選取：" + text; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fail); else fail();
  }
};
