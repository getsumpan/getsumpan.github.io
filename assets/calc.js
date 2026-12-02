/* Sumpan 算盤：股利合併 vs 分離課稅試算（免費網頁版）
 * 與免費版試算表同範圍：免稅額、標準扣除額、薪資與儲蓄投資特別扣除額、
 * 基本生活費差額、夫妻薪資分開計稅。金額一律以整數元計算，四捨五入。
 * 稅制數字來源：/plan/tax-figures.md（財政部公告）。
 * exKid：受扶養未成年子女免稅額（所得稅法第 17 條修正，2026/8/21 三讀通過，115 年度起加 5 成）。 */
(function (root) {
  "use strict";
  var P = {
    114: { ex: 97000, exKid: 97000, ex70: 145500, std: 131000, sal: 218000, br: [590000, 1330000, 2660000, 4980000], blt: 213000 },
    115: { ex: 101000, exKid: 151500, ex70: 151500, std: 136000, sal: 227000, br: [610000, 1380000, 2770000, 5190000], blt: 220000 }
  };
  var RATES = [5, 12, 20, 30, 40];          // 百分比
  var SAV_CAP = 270000;                       // 儲蓄投資特別扣除額（每戶）
  // 基本生活費（每人）放在 P[y].blt：114 年度 213,000；115 年度 220,000（財政部 2026/12/1 公告）
  var CREDIT_CAP = 80000;                     // 股利可抵減稅額上限（每戶）

  function rHalfUp(num, den) { return Math.floor((num * 2 + den) / (den * 2)); } // 非負整數用
  function prog(net, y) {                      // 回傳 [稅額, 邊際稅率%]
    var lims = P[y].br.concat([Infinity]), t = 0, lo = 0;
    for (var i = 0; i < RATES.length; i++) {
      var hi = lims[i];
      if (net <= hi) return [rHalfUp(t + (net - lo) * RATES[i], 100), RATES[i]];
      t += (hi - lo) * RATES[i]; lo = hi;
    }
  }
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.round(v) : 0; }

  function calc(inp) {
    var y = inp.year === 114 || inp.year === "114" ? 114 : 115, p = P[y];
    var married = !!inp.married, n = num(inp.n), n70 = num(inp.n70), adults = married ? 2 : 1;
    var kidCap = Math.max(0, n + Math.min(n70, adults) - adults);   // 未滿 70 歲人數扣掉未滿 70 歲的本人、配偶
    var kids = Math.min(num(inp.kids), kidCap);
    var w = [num(inp.w1), married ? num(inp.w2) : 0];
    var it = num(inp.interest), oth = num(inp.other), div = num(inp.div);
    var exAll = n * p.ex + kids * (p.exKid - p.ex) + n70 * p.ex70;
    var gd = p.std * (married ? 2 : 1);
    var sav = Math.min(it, SAV_CAP);
    var wi = w.map(function (x) { return x - Math.min(x, p.sal); });
    var blt = p.blt * (n + n70);
    var bltGap = Math.max(0, blt - (exAll + gd + sav));

    function variant(X, split) {
      var inc = wi[0] + wi[1] + it + oth + X, ex = exAll, stax = 0;
      if (split !== null) {
        inc -= wi[split]; ex -= p.ex;
        stax = prog(Math.max(0, wi[split] - p.ex), y)[0];
      }
      var net = Math.max(0, inc - ex - gd - sav - bltGap);
      var r = prog(net, y);
      return { tax: r[0] + stax, net: net, rate: r[1], split: split };
    }
    function plan(X) {
      var vs = [variant(X, null)];
      if (married) { vs.push(variant(X, 0)); vs.push(variant(X, 1)); }
      var best = vs[0];
      vs.forEach(function (v) { if (v.tax < best.tax) best = v; });
      return { tax: best.tax, net: best.net, rate: best.rate, split: best.split, all: vs.map(function (v) { return v.tax; }) };   // all：網頁完整版計算過程列出每種方式
    }
    var a = plan(div), b = plan(0);
    var credit = Math.min(rHalfUp(div * 85, 1000), CREDIT_CAP);
    var sepTax = rHalfUp(div * 28, 100);
    var A = a.tax - credit, B = b.tax + sepTax;
    return {
      year: y, combined: A, separate: B, diff: Math.abs(A - B),
      better: A < B ? "combined" : (B < A ? "separate" : "same"),
      detail: {
        combinedBase: a.tax, credit: credit, combinedNet: a.net, combinedRate: a.rate, combinedSplit: a.split,
        separateBase: b.tax, separateDivTax: sepTax, separateNet: b.net, separateRate: b.rate, separateSplit: b.split,
        combinedAll: a.all, separateAll: b.all, exemptions: exAll, standard: gd, salaryDed: w[0] - wi[0] + w[1] - wi[1], savings: sav, bltGap: bltGap, kidsCounted: kids, kidCap: kidCap
      }
    };
  }
  var api = { calc: calc, P: P };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SumpanDividend = api;
})(this);
