/* Sumpan 算盤：勞退自提節稅試算（2026＝115 年度、2027＝116 年度）
 * 自提金額＝月提繳工資 × 自提率，自當年度薪資所得中減除（勞工退休金條例第 14 條）。
 * 月提繳分級表：2026 用 115/1/1 生效版；2027 用勞動部 115.11.20 勞動福3字第1150154418號令修正、116/1/1 生效版
 *（只改第 26 級 30,300→30,900，配合最低工資 30,900）。
 * 116 年度免稅額、標準扣除額、薪資與身障特別扣除額、級距：財政部 2026-12-01 公告免予調整，與 115 年度相同（P116 = P115）。
 * 116 年度每人基本生活費尚未公告（約 2027 年 11 月底），暫用 115 年度 22 萬。
 * 稅額：免稅額、標準或列舉扣除、薪資特別扣除、儲蓄投資特別扣除、使用者自填的其他特別扣除、基本生活費差額、
 * 夫妻薪資分開計稅取低。稅制數字同 shared/tax_params.json 115 年度。金額整數元，四捨五入。 */
(function (root) {
  "use strict";
  var P115 = { ex: 101000, exKid: 151500, ex70: 151500, std: 136000, sal: 227000, br: [610000, 1380000, 2770000, 5190000],
    blt: 220000 };   // 115 年度每人基本生活費 22 萬（財政部 2026-12-01 公告）
  var TAXP = { 2026: P115, 2027: P115 };     // 2027（116 年度）依公告與 115 年度相同；基本生活費暫用 115 年度
  var PROVISIONAL = { 2026: false, 2027: false }, BLT_PENDING = { 2026: false, 2027: true }, P = P115;   // P、GRADES 保留給舊測試與相容用
  var RATES = [5, 12, 20, 30, 40], SAV_CAP = 270000;
  var G115 = [1500, 3000, 4500, 6000, 7500, 8700, 9900, 11100, 12540, 13500, 15840, 16500, 17280, 17880, 19047, 20008,
    21009, 22000, 23100, 24000, 25250, 26400, 27600, 28590, 29500, 30300, 31800, 33300, 34800, 36300, 38200, 40100,
    42000, 43900, 45800, 48200, 50600, 53000, 55400, 57800, 60800, 63800, 66800, 69800, 72800, 76500, 80200, 83900,
    87600, 92100, 96600, 101100, 105600, 110100, 115500, 120900, 126300, 131700, 137100, 142500, 147900, 150000];
  var G116 = G115.map(function (g) { return g === 30300 ? 30900 : g; });   // 116/1/1 起第 26 級改 30,900
  var GRADES_BY = { 2026: G115, 2027: G116 }, GRADES = G115;

  function rHalfUp(num, den) { return Math.floor((num * 2 + den) / (den * 2)); }
  function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.round(v) : 0; }
  function yr(y) { return String(y) === "2026" ? 2026 : 2027; }   // 未知年份退回最新年；每年 11 月加新年度
  function grade(wage, year) {
    var GRADES = GRADES_BY[yr(year)];
    wage = n(wage); if (!wage) return 0;
    for (var i = 0; i < GRADES.length; i++) if (wage <= GRADES[i]) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }
  function prog(net, P) {
    var lims = P.br.concat([Infinity]), t = 0, lo = 0;
    for (var i = 0; i < RATES.length; i++) {
      if (net <= lims[i]) return [rHalfUp(t + (net - lo) * RATES[i], 100), RATES[i]];
      t += (lims[i] - lo) * RATES[i]; lo = lims[i];
    }
  }
  /* h: { married, n, n70, kids, w:[本人薪資, 配偶薪資], interest, other, itemized, special } */
  function tax(h, year) {
    var P = TAXP[yr(year)];
    var adults = h.married ? 2 : 1, kidCap = Math.max(0, h.n + Math.min(h.n70, adults) - adults);
    var kids = Math.min(h.kids, kidCap);
    var exAll = h.n * P.ex + kids * (P.exKid - P.ex) + h.n70 * P.ex70;
    var gd = Math.max(P.std * adults, h.itemized), sav = Math.min(h.interest, SAV_CAP);
    var wi = h.w.map(function (x) { return x - Math.min(x, P.sal); });
    var bltGap = Math.max(0, P.blt * (h.n + h.n70) - (exAll + gd + sav + h.special));
    function v(split) {
      var inc = wi[0] + wi[1] + h.interest + h.other, ex = exAll, stax = 0;
      if (split !== null) { inc -= wi[split]; ex -= P.ex; stax = prog(Math.max(0, wi[split] - P.ex), P)[0]; }
      var net = Math.max(0, inc - ex - gd - sav - h.special - bltGap), r = prog(net, P);
      return { tax: r[0] + stax, net: net, rate: r[1], split: split };
    }
    var best = v(null);
    if (h.married) [0, 1].forEach(function (s) { var x = v(s); if (x.tax < best.tax) best = x; });
    best.kids = kids; best.kidCap = kidCap;
    return best;
  }
  /* inp: { year 2026|2027（自提的年份；不認得的年份當 2027）, wage 月薪, salary 全年薪資收入(含年終), startMonth 1–12, pct 1–6, prior 當年已自提, married, w2,
   *        n, n70, kids, interest, other, itemized, special } */
  function calc(inp) {
    var year = yr(inp.year), wage = n(inp.wage), g = grade(wage, year), pct = Math.min(6, Math.max(0, n(inp.pct)));
    var start = Math.min(12, Math.max(1, n(inp.startMonth) || 1)), months = 13 - start;
    var monthly = rHalfUp(g * pct, 100), contrib = monthly * months;
    var salary = Math.max(n(inp.salary), wage), prior = n(inp.prior), married = !!inp.married;
    var base = { married: married, n: n(inp.n), n70: n(inp.n70), kids: n(inp.kids), interest: n(inp.interest),
      other: n(inp.other), itemized: n(inp.itemized), special: n(inp.special) };
    function hh(sal) { var o = {}; for (var k in base) o[k] = base[k]; o.w = [Math.max(0, sal), married ? n(inp.w2) : 0]; return o; }
    var t0 = tax(hh(salary - prior), year), t1 = tax(hh(salary - prior - contrib), year);
    var t12 = tax(hh(salary - monthly * 12), year);
    var t12b = tax(hh(salary), year);
    var saved = t0.tax - t1.tax, saved12 = t12b.tax - t12.tax;
    return {
      year: year, taxYear: year - 1911, provisional: PROVISIONAL[year], bltPending: BLT_PENDING[year], grade: g, pct: pct, monthly: monthly, months: months, contrib: contrib,
      before: t0, after: t1, saved: saved, netCost: contrib - saved,
      ratio: contrib > 0 ? saved / contrib : 0,
      full: { contrib: monthly * 12, saved: saved12, before: t12b, after: t12 }
    };
  }
  var api = { calc: calc, grade: grade, tax: tax, GRADES: GRADES, GRADES_BY: GRADES_BY, P: P, TAXP: TAXP, PROVISIONAL: PROVISIONAL };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SumpanPension = api;
})(this);
