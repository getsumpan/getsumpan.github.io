/* 育兒補助一次算：畫面。計算在 baby.js；資料只存在這支手機（localStorage），不上傳。 */
(function () {
  "use strict";
  var B = window.SumpanBaby, F = window.SumpanFmt, $ = function (id) { return document.getElementById(id); };
  var KEY = "sumpan-baby-v1", form = $("wiz"), now = new Date(), TY = now.getFullYear(), TM = now.getMonth() + 1;
  var money = function (n) { return F.money(n); };
  function radio(name) { var x = [].filter.call(form.elements[name] || [], function (e) { return e.checked; })[0]; return x ? x.value : null; }
  function setRadio(name, v) { [].forEach.call(form.elements[name] || [], function (e) { if (e.value === String(v)) e.checked = true; }); }
  function hasOpt(sel, v) { return [].some.call(sel.options, function (o) { return o.value === String(v); }); }
  function num(id, lo, hi) { var v = Math.round(Number($(id).value)); if (!isFinite(v)) v = lo; return Math.min(Math.max(v, lo), hi); }
  // 年月選單：預設今天起 6 個月後
  for (var y = TY - 5; y <= TY + 2; y++) $("by").appendChild(new Option(y + " 年", y));
  for (var m = 1; m <= 12; m++) $("bm").appendChild(new Option(m + " 月", m));
  var d6 = B.ym(TY, TM, 7); $("by").value = d6.y; $("bm").value = d6.m;
  [].forEach.call(form.querySelectorAll("[data-derived]"), function (el) { el.addEventListener("input", function () { el.dataset.touched = "1"; }); });

  function who() { var w = radio("who"); return { mom: w === "mom" || w === "both", dad: w === "dad" || w === "both" }; }
  function derive() {   // 預設值跟著前面的答案走，使用者改過就不動
    var w = who(), mw = $("mom-work").value, dw = $("dad-work").value;
    if ($("mom-leave").dataset.touched !== "1") $("mom-leave").value = w.mom && mw === "co" ? 6 : 0;
    if ($("dad-leave").dataset.touched !== "1") $("dad-leave").value = !(w.mom && mw === "co") && w.dad && dw === "co" ? 6 : 0;
    if ($("cs").dataset.touched !== "1") {
      var end = 1;
      ["mom", "dad"].forEach(function (k) { var l = Number($(k + "-leave").value) || 0; if (l && w[k]) end = Math.max(end, Number($(k + "-start").value) + l - 1); });
      $("cs").value = Math.min(Math.max(end + 1, 2), 23);
    }
  }
  function show() {
    var w = who();
    $("mom-pay-row").hidden = !w.mom; $("dad-pay-row").hidden = !w.dad;
    form.querySelector('[data-q="pay"]').hidden = !w.mom && !w.dad;
    ["work", "leave", "start"].forEach(function (s) { $("mom-" + s + "-row").hidden = !w.mom; $("dad-" + s + "-row").hidden = !w.dad; });
    $("cs-row").hidden = radio("care0") === "home";
    $("sep1-row").hidden = Number($("bm").value) !== 9;
  }
  function input() {
    var w = who();
    function p(k) {
      return { work: w[k] ? $(k + "-work").value : "none", salary: F.parse($(k + "-pay").value), leave: w[k] ? num(k + "-leave", 0, 6) : 0, start: num(k + "-start", 1, 36) };
    }
    return { birth: { y: Number($("by").value), m: Number($("bm").value) }, sep1: Number($("bm").value) === 9 && $("sep1").checked,
             today: { y: TY, m: TM }, order: Number(radio("order")), multiples: Number(radio("mult")),
             mom: p("mom"), dad: p("dad"), care0: radio("care0"), careStart: num("cs", 2, 23), care2: $("care2").value };
  }
  function ymText(inp, idx) { var d = B.ym(inp.birth.y, inp.birth.m, idx); return d.y + "/" + (d.m < 10 ? "0" : "") + d.m; }
  var WHY = { "not-1y": "就業保險未滿 1 年，不能領", union: "職業工會加保沒有就業保險，不能領", none: "沒有就業保險，不能領", "over-3": "子女滿 3 歲後的月份不能領，已扣除" };
  function row(label, note, amt) {
    var tr = document.createElement("tr"), a = document.createElement("td"), b = document.createElement("td");
    a.textContent = label; if (note) { var s = document.createElement("small"); s.textContent = note; a.appendChild(s); }
    b.className = "n"; b.textContent = amt; tr.appendChild(a); tr.appendChild(b); return tr;
  }
  function events(inp, r) {   // [月序, 行事曆標題, 說明]
    var ev = [], by = inp.birth.y;
    ev.push([1, "出生登記", "出生後 60 日內到戶政事務所辦出生登記，並申請" + (inp.care0 !== "home" && inp.careStart <= 1 ? "托育補助" : "未滿 2 歲育兒津貼（戶籍地公所或線上），60 日內申請才能從出生當月起領")]);
    if (by >= B.P.birthSubsidyFrom) ev.push([1, "生育給付申請", inp.mom.work !== "none" ? "媽媽向勞保局申請勞保生育給付，生育補助一併發給" : "媽媽有參加社會保險（國保、公保、農保等）：申請生育給付時，生育補助一併發給；未參加社會保險：向戶政事務所（一站式）或勞保局申請生育補助"]);
    ["mom", "dad"].forEach(function (k) {
      var p = inp[k]; if (!p.leave || p.work !== "co") return;
      var nm = k === "mom" ? "媽媽" : "爸爸";
      ev.push([p.start - 1, "育嬰假申請", nm + "向公司書面申請育嬰留職停薪（期限依公司規定）"]);
      ev.push([p.start, "育嬰津貼申請", nm + "留停開始後，到勞保局 e 化服務系統申請育嬰留職停薪津貼"]);
    });
    if (inp.care0 !== "home") ev.push([inp.careStart, "托育補助申請", "送托後 15 日內申請托育補助（托嬰中心協助，或向居家托育服務中心申請）"]);
    else if (inp.care2 === "stay") ev.push([26, "托育補助申請", "2 歲後送準公共保母：送托後 15 日內向居家托育服務中心申請托育補助"]);
    if (inp.care2 === "home") ev.push([25, "育兒津貼續辦", "滿 2 歲：滿 2 歲當月仍領育兒津貼或托育補助者，免重新申請；請確認已接續，未接續者向戶籍地公所申請（當年 12/31 前可補申請）"]);
    if (inp.care2 === "stay") ev.push([37, "育兒津貼續辦", "滿 3 歲：確認 2 歲以上育兒津貼已接續，未接續者向戶籍地公所申請"]);
    if (inp.care2 !== "cheap") ev.push([B.idxOf(by, inp.birth.m, r.y5, 8), "幼兒園補助", "學齡滿 5 歲：育兒津貼改為 5 歲就學補助，依幼兒園通知辦理"]);
    var CODE = { "出生登記": "birth", "生育給付申請": "birthpay", "育嬰假申請": "leave", "育嬰津貼申請": "leavepay", "托育補助申請": "care", "育兒津貼續辦": "age2", "幼兒園補助": "age5" }, seen = {};
    ev.forEach(function (e) { var c = CODE[e[1]] || "x"; seen[c] = (seen[c] || 0) + 1; e[3] = c + seen[c]; });
    return ev.sort(function (a, b) { return a[0] - b[0]; });
  }
  var last = null;
  function run() {
    derive(); show();
    var inp = input(), r = B.calc(inp); last = { inp: inp, r: r };
    try { localStorage.setItem(KEY, JSON.stringify({ by: inp.birth.y, bm: inp.birth.m, sep1: $("sep1").checked, who: radio("who"), mp: $("mom-pay").value, dp: $("dad-pay").value,
      order: radio("order"), mult: radio("mult"), mw: $("mom-work").value, dw: $("dad-work").value, ml: $("mom-leave").value, dl: $("dad-leave").value,
      ms: $("mom-start").value, ds: $("dad-start").value, c0: radio("care0"), cs: $("cs").value, c2: $("care2").value,
      touched: ["mom-leave", "dad-leave", "cs"].filter(function (id) { return $(id).dataset.touched === "1"; }) })); } catch (e) { /* 存不了不影響 */ }
    var old = inp.birth.y < 2024;   // 113 年以前的月份金額規定不同，只算從這個月起
    $("big-label").textContent = old ? "從這個月起到上大班前，還能領" : "從懷孕到上大班前，大約可領";
    $("total").textContent = money(old ? r.fromNow : r.total);
    var born = r.todayIdx > 1, s = [];
    if (r.credit && !old) s.push("其中托育補助 " + money(r.credit) + "（按月撥付，實際托育費較低時按實際金額），其他補助 " + money(r.cash) + "。");
    if (r.finished) s.push("孩子已過學齡 5 歲，這些補助都已結束。");
    else if (old) s.push("2023 年以前出生：過去月份依當時規定，金額與現在不同，所以只算從這個月起。");
    else if (born) s.push("從這個月起還能領 " + money(r.fromNow) + "。");
    if (r.notes.indexOf("born-before-2026") >= 0) s.push("2025 年以前出生，生育給付已在當時發給，不計入。");
    if (["mom", "dad"].some(function (k) { var p = inp[k]; return p.work !== "none" && p.salary < B.P.minWage[Math.min(Math.max(inp.birth.y, 2026), 2027)]; })) s.push("薪水低於基本工資：部分工時者以實際投保薪資為準。");
    $("sum").textContent = s.join("");
    // 分項
    var rows = $("rows"); rows.textContent = "";
    if (old) rows.appendChild(row("2023 年以前出生", "過去月份依當時規定，只在下方「每個階段每月領多少」列出從這個月起的金額", ""));
    else {
    if (r.A) rows.appendChild(row("生育給付＋生育補助", r.Agive ? "勞保生育給付 " + money(r.Agive) + "（投保薪資 × 2 個月" + (inp.multiples > 1 ? " × " + inp.multiples + " 胎" : "") + "）＋補助 " + money(r.A - r.Agive) + "，合計每胎 10 萬" : "每胎合計 10 萬", money(r.A)));
    ["mom", "dad"].forEach(function (k) {
      var p = inp[k], nm = k === "mom" ? "媽媽" : "爸爸"; if (!p.leave) return;
      if (r.B[k]) rows.appendChild(row(nm + "育嬰留職停薪津貼", "投保薪資 " + F.num(r.Bw[k]) + " × 80% = 每月 " + F.num(r.Bm[k]) + "，" + Math.round(r.B[k] / r.Bm[k]) + " 個月" + (r.Bwhy[k] ? "；" + WHY[r.Bwhy[k]] : ""), money(r.B[k])));
      else rows.appendChild(row(nm + "育嬰留職停薪津貼", WHY[r.Bwhy[k]] || "", money(0)));
    });
    var a = B.P.allowance, o = Math.min(inp.order, 3) - 1;
    if (r.C1) rows.appendChild(row("未滿 2 歲育兒津貼", "每月 " + F.num(a[o]) + (inp.multiples > 1 ? " 起（每個孩子分別算）" : "") + "，出生當月到滿 2 歲當月" + (inp.care0 !== "home" ? "中沒送托的月份" : ""), money(r.C1)));
    if (r.C2) rows.appendChild(row("托育補助（按月撥付）", (inp.care0 === "public" ? "公共托育" : "準公共") + "每月 " + F.num(B.P.care[inp.care0 === "public" ? "public" : "quasi"][o]) + (inp.care2 === "stay" ? "，延長到 3 歲" : "") + "；實際托育費較低時按實際金額", money(r.C2)));
    if (inp.care2 === "cheap") rows.appendChild(row("2 歲以上育兒津貼", "讀公立、非營利或準公共幼兒園改繳平價學費，不領育兒津貼", money(0)));
    else if (r.D) rows.appendChild(row("2 歲以上育兒津貼", "每月 " + F.num(a[o]) + "，領到 " + r.y5 + " 年 7 月（之後改為 5 歲就學補助）", money(r.D)));
    }
    // 階段
    var ph = $("phases"); ph.textContent = "";
    if (r.A && r.todayIdx <= 1) ph.appendChild(row("出生（一次）", "生育給付＋生育補助", money(r.A)));
    var keys = Object.keys(r.months).map(Number).sort(function (x, y) { return x - y; }), seg = null;
    function flush() { if (!seg || (old && seg.b < r.todayIdx)) return; if (old) seg.a = Math.max(seg.a, r.todayIdx); var tr = row("第 " + seg.a + (seg.b > seg.a ? "–" + seg.b : "") + " 個月", ymText(inp, seg.a) + (seg.b > seg.a ? "–" + ymText(inp, seg.b) : "") + "：" + seg.what, money(seg.v));
      if (seg.b < r.todayIdx) tr.className = "past"; if (seg.a <= r.todayIdx && r.todayIdx <= seg.b) tr.className = "now"; ph.appendChild(tr); }
    keys.forEach(function (k) {
      var x = r.months[k], v = x.B + x.C1 + x.C2 + x.D, what = [x.B ? "育嬰津貼" : "", x.C1 ? "育兒津貼" : "", x.C2 ? "托育補助" : "", x.D ? "育兒津貼" : ""].filter(Boolean).join("＋");
      if (seg && seg.v === v && seg.what === what && seg.b === k - 1) seg.b = k; else { flush(); seg = { a: k, b: k, v: v, what: what }; }
    });
    flush();
    // 應辦事項
    var td = $("todo"); td.textContent = ""; var ev = events(inp, r), nx = null;
    ev.forEach(function (e) { var tr = row(e[0] < 1 ? "出生前" : ymText(inp, e[0]), "", ""); tr.firstChild.className = "n"; tr.lastChild.className = ""; tr.lastChild.textContent = e[2];
      if (e[0] < r.todayIdx) tr.className = "past"; else if (!nx) nx = e; td.appendChild(tr); });
    $("next").textContent = nx ? (nx[0] < 1 ? "出生前" : ymText(inp, nx[0])) + "：" + nx[2] : "目前沒有要辦的事。";
    last.ev = ev;
  }
  function ics() {
    if (!last) return;
    var inp = last.inp, pad = function (n) { return (n < 10 ? "0" : "") + n; }, st = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sumpan//baby-benefits//ZH", "CALSCALE:GREGORIAN"];
    last.ev.forEach(function (e, i) {
      if (e[0] < last.r.todayIdx) return;
      var d = B.ym(inp.birth.y, inp.birth.m, Math.max(e[0], 0)), d2 = new Date(Date.UTC(d.y, d.m - 1, 2));
      L.push("BEGIN:VEVENT", "UID:sumpan-baby-" + e[3] + "@getsumpan.github.io", "DTSTAMP:" + st,
             "DTSTART;VALUE=DATE:" + d.y + pad(d.m) + "01", "DTEND;VALUE=DATE:" + d2.getUTCFullYear() + pad(d2.getUTCMonth() + 1) + pad(d2.getUTCDate()),
             "SUMMARY:" + e[1], "DESCRIPTION:" + e[2].replace(/[,;\\]/g, function (c) { return "\\" + c; }), "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    var url = URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" })), link = document.createElement("a");
    link.href = url; link.download = "育兒補助提醒.ics"; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $("msg").textContent = "已產生行事曆檔，打開後選「加入」。之後有新規定，請再按一次更新。";
  }
  // 還原存檔
  var sv = null; try { sv = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { sv = null; }
  if (sv && typeof sv === "object") {
    if (hasOpt($("by"), sv.by)) $("by").value = sv.by;
    if (sv.bm >= 1 && sv.bm <= 12) $("bm").value = sv.bm;
    $("sep1").checked = !!sv.sep1; setRadio("who", sv.who); setRadio("order", sv.order); setRadio("mult", sv.mult); setRadio("care0", sv.c0);
    [["mom-pay", "mp"], ["dad-pay", "dp"], ["mom-leave", "ml"], ["dad-leave", "dl"], ["mom-start", "ms"], ["dad-start", "ds"], ["cs", "cs"]].forEach(function (x) { if (sv[x[1]] != null) $(x[0]).value = String(sv[x[1]]).slice(0, 12); });
    [["mom-work", "mw"], ["dad-work", "dw"], ["care2", "c2"]].forEach(function (x) { if (hasOpt($(x[0]), sv[x[1]])) $(x[0]).value = sv[x[1]]; });
    (sv.touched || []).forEach(function (id) { if ($(id)) $(id).dataset.touched = "1"; });
  }
  $("ics").addEventListener("click", ics);
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    form.reset(); var d = B.ym(TY, TM, 7); $("by").value = d.y; $("bm").value = d.m;
    ["mom-leave", "dad-leave", "cs"].forEach(function (id) { delete $(id).dataset.touched; });
    run(); form.dispatchEvent(new Event("change", { bubbles: true }));
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    $("msg").textContent = "已清除這支手機上的資料，回到預設值。";
  });
  form.addEventListener("input", run); form.addEventListener("change", run);
  run();
})();
