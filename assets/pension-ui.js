(function () {
  "use strict";
  var dirty = false, mark = function (e) { if (e.isTrusted && e.target.id !== "clear") dirty = true; };
  ["input", "change", "click"].forEach(function (t) { document.addEventListener(t, mark, true); });
  var C = window.SumpanPension, F = window.SumpanFmt, $ = function (id) { return document.getElementById(id); };
  var KEY = "sumpan-pension-v1", IDS = ["wage", "salary", "prior", "w2", "n", "n70", "kids", "interest", "other", "itemized", "special"];
  var sel = $("start"), now = new Date(), ny = now.getFullYear();
  function radio(name) { var x = document.querySelector('input[name="' + name + '"]:checked'); return x ? x.value : ""; }
  function setYear(y) { var x = document.querySelector('input[name="year"][value="' + (String(y) === "2027" ? "2027" : "2026") + '"]'); if (x) x.checked = true; }
  if (ny >= 2027) setYear("2027");   // 跨年後預設算新的一年
  // 預設月份：今年就從這個月；選明年從 1 月；選過去的年份從 12 月
  function defMonth(y) { return ny === y ? now.getMonth() + 1 : ny < y ? 1 : 12; }
  for (var m = 1; m <= 12; m++) sel.insertAdjacentHTML("beforeend", '<option value="' + m + '">' + m + " 月</option>");
  sel.value = defMonth(+radio("year"));
  // 換年份：月份回到預設、「當年已自提」歸零，避免沿用另一年的數字
  document.querySelectorAll('input[name="year"]').forEach(function (x) { x.addEventListener("change", function () { sel.value = defMonth(+radio("year")); $("prior").value = "0"; }); });
  var salaryTouched = false;
  $("salary").addEventListener("input", function () { salaryTouched = true; this.dataset.touched = "1"; });
  $("wage").addEventListener("input", function () { if (!salaryTouched) $("salary").value = F.num(F.parse($("wage").value) * 13); });
  var last = null;
  function run() {
    var married = radio("married") === "1"; $("w2-row").hidden = !married;
    var year = +radio("year") === 2027 ? 2027 : 2026;
    $("y-note").hidden = year !== 2027; $("start-l").textContent = "從 " + year + " 年幾月開始";
    $("res-year").textContent = "試算結果：" + (year - 1911) + " 年度（" + (year + 1) + " 年 5 月申報）" + (year === 2027 ? "，稅制暫用 115 年度" : "，基本生活費暫用 21.3 萬，待公告");
    var inp = { year: year, wage: F.parse($("wage").value), salary: F.parse($("salary").value), startMonth: +sel.value, pct: +radio("pct"),
      prior: F.parse($("prior").value), married: married, w2: F.parse($("w2").value), n: F.parse($("n").value), n70: F.parse($("n70").value),
      kids: F.parse($("kids").value), interest: F.parse($("interest").value), other: F.parse($("other").value),
      itemized: F.parse($("itemized").value), special: F.parse($("special").value) };
    var s = {}; IDS.forEach(function (k) { s[k] = $(k).value; }); s.pct = inp.pct; s.year = year; s.savedIn = ny; s.start = inp.startMonth; s.married = married; s.touched = salaryTouched;
    if (dirty) F.store(KEY, s);   // 使用者動過才存，清除後不再寫回預設值
    $("salary-hint").hidden = !(inp.wage && inp.salary && inp.salary < inp.wage * 12);
    $("prior-hint").hidden = inp.prior <= 108000; inp.prior = Math.min(inp.prior, 108000);   // 法定上限
    var short = inp.n + inp.n70 < (married ? 2 : 1); $("heads-hint").hidden = !short;
    var r = C.calc(inp); last = { inp: inp, r: r };
    if (short) { ["k-month", "k-contrib", "k-ratio", "k-full"].forEach(function (k) { $(k).textContent = "—"; }); $("steps").innerHTML = ""; $("saved").textContent = "—"; $("sum").textContent = "請先把家裡人數填完整（要含你自己）。"; return; }
    $("saved").textContent = "少繳 " + F.money(r.saved);
    $("saved").dataset.empty = inp.wage ? "" : "1";   // 還沒填月薪
    if (!inp.wage) $("sum").textContent = "先填月薪。";
    else if (r.before.tax === 0) $("sum").textContent = "依你填的數字，不自提的應納稅額已經是 0，自提不會再少繳稅。";
    else $("sum").textContent = "從 " + inp.startMonth + " 月開始自提 " + r.pct + "%，" + inp.year + " 年共自提 " + r.months + " 個月。綜所稅從 " + F.money(r.before.tax) + " 變成 " + F.money(r.after.tax) + "。";
    $("k-month").textContent = F.money(r.monthly);
    $("k-contrib").textContent = F.money(r.contrib);
    $("k-ratio").textContent = r.contrib ? F.money(r.saved / r.contrib * 100) : "—";
    $("k-full").textContent = F.money(r.full.saved);
    var who = ["，本人薪資分開計稅", "，配偶薪資分開計稅"];
    var rows = [
      ["月提繳工資（分級表）", F.money(r.grade)],
      ["每月自提 " + r.pct + "%", F.money(r.monthly)],
      [inp.year + " 年自提月數", r.months + " 個月"],
      [inp.year + " 年自提合計（從薪資所得扣除）", F.money(r.contrib)],
      ["不自提：所得淨額", F.money(r.before.net)],
      ["不自提：應納稅額（最高稅率 " + r.before.rate + "%" + (r.before.split !== null ? who[r.before.split] : "") + "）", F.money(r.before.tax)],
      ["自提後：所得淨額", F.money(r.after.net)],
      ["自提後：應納稅額（最高稅率 " + r.after.rate + "%" + (r.after.split !== null ? who[r.after.split] : "") + "）", F.money(r.after.tax)],
      [inp.year + " 年少繳的稅", F.money(r.saved)],
      ["扣掉少繳的稅，" + inp.year + " 年實領實際少", F.money(r.netCost)]
    ];
    $("steps").innerHTML = rows.map(function (x) { return "<tr><td>" + x[0] + "</td><td>" + x[1] + "</td></tr>"; }).join("");
  }
  $("copy").addEventListener("click", function () {
    if (!last) return; var r = last.r, i = last.inp;
    var text = "我用 Sumpan 算盤的試算工具算勞退自提的節稅效果（" + r.taxYear + " 年度" + (r.provisional ? "，稅制暫用 115 年度" : "，基本生活費暫用 21.3 萬") + "）：月薪 " + F.num(i.wage) + " 元、全年薪資 " + F.num(i.salary) +
      " 元，從 " + i.startMonth + " 月開始自提 " + r.pct + "%。月提繳工資 " + F.num(r.grade) + " 元，每月自提 " + F.num(r.monthly) + " 元，" + r.year + " 年共 " +
      F.num(r.contrib) + " 元。試算的綜所稅從 " + F.num(r.before.tax) + " 元變成 " + F.num(r.after.tax) + " 元，少繳 " + F.num(r.saved) +
      " 元。\n請解釋這個計算過程，以及勞退自提在稅法上的規定。請不要提供投資買賣建議。";
    F.copy(text, $("copy-msg"));
  });
  var s = F.store(KEY);
  if (s) {
    IDS.forEach(function (k) { if (s[k] != null) $(k).value = s[k]; });
    var p = document.querySelector('input[name="pct"][value="' + s.pct + '"]'); if (p) p.checked = true;
    var mm = document.querySelector('input[name="married"][value="' + (s.married ? 1 : 0) + '"]'); if (mm) mm.checked = true;
    // 存檔當年回訪：還原年份與月份。跨年回訪或舊存檔（沒有 savedIn）：用今年預設，已自提歸零，避免算錯月數
    if (s.savedIn === ny || (!s.savedIn && ny < 2027)) { if (s.year) setYear(String(s.year)); if (s.start) sel.value = s.start; }
    else { sel.value = defMonth(+radio("year")); $("prior").value = "0"; }
    salaryTouched = !!s.touched; if (salaryTouched) $("salary").dataset.touched = "1";
  }
  window.SumpanWizard({ change: run });
  run();
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    location.reload();   // 回到預設值，畫面與儲存都清空
  });
})();
