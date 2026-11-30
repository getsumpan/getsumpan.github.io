(function () {
  "use strict";
  var L = window.SumpanLTC, F = window.SumpanFmt, $ = function (id) { return document.getElementById(id); };
  var KEY = "sumpan-ltc-v1", cty = $("county"), town = $("town");
  L.COUNTIES.forEach(function (c) { cty.appendChild(new Option(c, c, false, c === "臺北市")); });
  function towns() {
    town.textContent = "";
    var list = L.REMOTE[cty.value];
    $("town-row").hidden = !list;
    if (!list) return;
    town.appendChild(new Option("其他鄉鎮市區", ""));
    list.forEach(function (t) { town.appendChild(new Option(t, t)); });
  }
  var bad = [];
  function opt(id) {
    var v = $(id).value.trim(); if (v === "") return null;
    var n = F.parse(v); if (!n && !/^[0０]+$/.test(v)) bad.push($(id).previousElementSibling.textContent.replace(/只限.*/, ""));
    return n;
  }
  var NAMES = { care: "照顧及專業服務（每月）", trans: "交通接送（每月）", respite: "喘息服務（每年）", aids: "輔具與居家無障礙（每 3 年）" };
  var last = null;
  function run() {
    bad = [];
    var inp = { level: $("level").value, cls: $("cls").value, county: cty.value, town: town.value, foreign: $("foreign").value === "1",
                aidsGroup: $("aids").value, careUse: opt("care-use"), transUse: opt("trans-use"), respiteUse: opt("resp-use"), aidsUse: opt("aids-use") };
    try { localStorage.setItem(KEY, JSON.stringify({ level: inp.level, cls: inp.cls, county: inp.county, town: inp.town, foreign: $("foreign").value, aids: inp.aidsGroup })); } catch (e) { /* 存不了不影響 */ }
    var r = L.calc(inp); last = { r: r, inp: inp }; if (!r) return;
    var custom = inp.careUse !== null || inp.transUse !== null;
    $("big-label").textContent = custom ? "依你填的使用金額，家裡每月自付" : "額度用滿時，家裡每月自付";
    $("month-self").textContent = F.money(r.monthSelf);
    $("sum").textContent = "照顧服務與交通接送每月政府最多付 " + F.money(r.monthGov) + "；你家住第 " + r.zone + " 區，部分負擔比率：照顧服務 " + r.rates.care + "%、交通 " + r.rates.trans + "%。" +
      (bad.length ? "「" + bad.join("、") + "」請填數字，現在當作 0。" : "") + (inp.foreign ? "有外籍看護，照顧服務額度只有 30%（" + F.money(r.care.quota) + "），不能用在居家照顧服務。" : "");
    var body = $("rows"); body.textContent = "";
    ["care", "trans", "respite", "aids"].forEach(function (k) {
      var x = r[k], tr = document.createElement("tr"), a = document.createElement("td"), b = document.createElement("td"), c = document.createElement("td");
      a.textContent = NAMES[k]; var s = document.createElement("small"); s.textContent = "自付比率 " + r.rates[k] + "%" + (x.over ? "，超出額度 " + F.money(x.over) + " 全額自費" : ""); a.appendChild(s);
      b.className = c.className = "n"; b.textContent = F.money(x.quota); c.textContent = F.money(x.self);
      tr.appendChild(a); tr.appendChild(b); tr.appendChild(c); body.appendChild(tr);
    });
    $("year-gov").textContent = F.money(r.yearGov); $("year-self").textContent = F.money(r.yearSelf);
  }
  $("copy").addEventListener("click", function () {
    if (!last || !last.r) return; var r = last.r, i = last.inp;
    var t = ["【長照補助試算】第 " + i.level + " 級、" + $("cls").selectedOptions[0].textContent + "、" + i.county + (i.town ? i.town : "") + (i.foreign ? "、有外籍看護" : ""),
      "照顧及專業服務：每月額度 " + F.money(r.care.quota) + "，自付 " + F.money(r.care.self),
      "交通接送：每月額度 " + F.money(r.trans.quota) + "，自付 " + F.money(r.trans.self),
      "喘息服務：每年額度 " + F.money(r.respite.quota) + "，自付 " + F.money(r.respite.self),
      "輔具與居家無障礙：3 年額度 " + F.money(r.aids.quota) + "，自付 " + F.money(r.aids.self),
      "每月家裡自付合計（照顧＋交通）：" + F.money(r.monthSelf),
      "試算依《長期照顧服務申請及給付辦法》114.6.19 修正版，實際以照專核定為準。getsumpan.github.io/long-term-care/"].join("\n");
    var msg = $("copy-msg");
    function fb() { msg.textContent = "瀏覽器不允許自動複製，請手動選取：" + t; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = "已複製，可以貼到家人群組。"; }, fb); else fb();
  });
  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { saved = null; }
  if (saved && typeof saved === "object") { ["level", "cls"].forEach(function (k) { if (saved[k]) $(k).value = saved[k]; }); if (saved.county && L.COUNTIES.indexOf(saved.county) >= 0) cty.value = saved.county; if (saved.foreign) $("foreign").value = saved.foreign; if (saved.aids) $("aids").value = saved.aids; }
  towns(); if (saved && saved.town) town.value = saved.town;
  $("clear").addEventListener("click", function () {
    $("level").value = "4"; $("cls").value = "3"; cty.value = "臺北市"; $("foreign").value = "0"; $("aids").value = "g1";
    ["care-use", "trans-use", "resp-use", "aids-use"].forEach(function (id) { $(id).value = ""; });
    towns(); run();
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    $("copy-msg").textContent = "已清除這台裝置上的長照試算選項，表單已回到預設值。";
  });
  cty.addEventListener("change", function () { towns(); run(); });
  $("f").addEventListener("input", run); $("f").addEventListener("change", run);
  run();
})();
