(function () {
  "use strict";
  var C = window.SumpanDividend, f = document.getElementById("f");
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Math.round(n).toLocaleString("zh-TW"); };
  var money = function (n) { return "NT$" + fmt(n); };
  var parse = window.SumpanNum.parse;
  var BEADS = 20;

  function rod(svg, value, max) {
    if (!svg.firstChild) {
      var h = '<line class="bar" x1="0" y1="15" x2="400" y2="15"/>';
      for (var i = 0; i < BEADS; i++) h += '<circle r="7" cy="15" cx="' + (393 - i * 15) + '"/>';
      svg.innerHTML = h;
    }
    var k = max > 0 ? Math.round(value / max * BEADS) : 0;
    if (value > 0 && k === 0) k = 1;
    var cs = svg.querySelectorAll("circle");
    for (var j = 0; j < BEADS; j++) cs[j].setAttribute("cx", j < k ? 8 + (k - 1 - j) * 15 : 393 - (j - k) * 15);
    // 撥到左邊的珠子代表稅額；右邊的是剩下的珠子
    for (var m = 0; m < BEADS; m++) cs[m].style.opacity = m < k ? 1 : 0.18;
  }
  var who = ["本人薪資分開計稅", "配偶薪資分開計稅"];

  function run() {
    var married = f.married.value === "1";
    $("w2-row").hidden = !married;
    var n = parse(f.n.value), n70 = parse(f.n70.value), kids = parse(f.kids.value);
    $("heads-hint").hidden = !(married && n + n70 < 2);
    var r = C.calc({ year: Number(f.year.value), married: married, n: n, n70: n70, kids: kids, w1: parse(f.w1.value),
      w2: parse(f.w2.value), interest: parse(f.interest.value), other: parse(f.other.value), div: parse(f.div.value) });
    var d = r.detail, div = parse(f.div.value);
    $("kids-hint").hidden = !(kids > d.kidCap);
    if (div === 0) {
      $("verdict").textContent = "填入股利所得就能比較";
      $("verdict-sub").textContent = "沒有股利時，兩種方式的稅額一樣。";
    } else if (r.better === "same") {
      $("verdict").textContent = "兩種方式稅額一樣";
      $("verdict-sub").textContent = "選哪一種都可以。";
    } else {
      $("verdict").textContent = (r.better === "combined" ? "合併計稅" : "分離課稅") + "少繳 " + money(r.diff);
      $("verdict-sub").textContent = r.better === "combined"
        ? "股利併入綜合所得，用 8.5% 抵減稅額比較划算。"
        : "你的所得進到較高級距，股利單獨按 28% 計稅比較省。";
    }
    $("ta").textContent = money(r.combined);
    $("tb").textContent = money(r.separate);
    var max = Math.max(r.combined, r.separate, 0);
    rod($("rod-a"), Math.max(r.combined, 0), max);
    rod($("rod-b"), Math.max(r.separate, 0), max);
    $("scale").textContent = max > 0 ? "每顆珠子約 " + money(max / BEADS) + "。" : "";
    if (r.combined < 0) $("scale").textContent += " 合併計稅為負數，代表可以退稅 " + money(-r.combined) + "。";
    var rows = [
      ["免稅額合計", d.exemptions], ["標準扣除額", d.standard], ["薪資特別扣除額", d.salaryDed],
      ["儲蓄投資特別扣除額", d.savings], ["基本生活費差額", d.bltGap],
      ["合併：綜合所得淨額" + (d.combinedSplit !== null ? "（" + who[d.combinedSplit] + "後其餘部分）" : ""), d.combinedNet],
      ["合併：應納稅額（適用 " + d.combinedRate + "% 級距）", d.combinedBase],
      ["合併：減股利可抵減稅額 8.5%（上限 8 萬）", -d.credit],
      ["合併計稅合計", r.combined],
      ["分離：綜合所得淨額（不含股利）" + (d.separateSplit !== null ? "（" + who[d.separateSplit] + "後其餘部分）" : ""), d.separateNet],
      ["分離：綜合所得應納稅額", d.separateBase],
      ["分離：股利 × 28%", d.separateDivTax],
      ["分離課稅合計", r.separate]
    ];
    $("steps").innerHTML = rows.map(function (x) {
      return "<tr><td>" + x[0] + "</td><td>" + (x[1] < 0 ? "−" + fmt(-x[1]) : fmt(x[1])) + "</td></tr>";
    }).join("");
  }
  // 手機：結果在畫面外時，底部固定一條小結果列，點了捲到結果（品管 M5）
  var res = document.querySelector("section.result"), bar = document.createElement("button");
  bar.type = "button"; bar.className = "sticky-res";
  document.body.appendChild(bar);
  bar.addEventListener("click", function () { res.scrollIntoView({ behavior: "smooth", block: "start" }); });
  function chk() { var r = res.getBoundingClientRect(); bar.classList.toggle("on", r.top > window.innerHeight); }   // 結果還在下方才顯示
  window.addEventListener("scroll", chk, { passive: true }); window.addEventListener("resize", chk); setTimeout(chk, 0);
  var run0 = run; run = function () { run0(); bar.textContent = $("verdict").textContent + "　看明細 ↓"; };
  f.addEventListener("input", run);
  f.addEventListener("change", run);
  f.addEventListener("submit", function (e) { e.preventDefault(); });
  Array.prototype.forEach.call(f.querySelectorAll('input[type="text"]'), function (el) {
    el.addEventListener("blur", function () { if (window.SumpanNum.bad(el.value)) return; var v = parse(el.value); el.value = v ? fmt(v) : "0"; });   // 看不懂的保留原字並提示
    el.addEventListener("focus", function () { el.select(); });
  });
  run();
})();
