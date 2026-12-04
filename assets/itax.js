/* Sumpan 綜所稅免費版計算（公開，放 site/assets/itax.js）
 * 範圍：本人、配偶＋親屬 4 人；薪資、利息、股利、其他所得；免稅額、標準或列舉合計、薪資、儲蓄投資、身障、基本生活費差額；
 * 全部合併／本人薪資分開／配偶薪資分開 × 股利合併或 28% 分開＝6 種。
 * 規則與完整版核心 full=false 相同（webfull/tests/cmp_itax_free.js 比對 0 差異）；參數由建置程式從 shared/tax_params.json 注入 T。 */
(function (root) {
  "use strict";
  var T = {"years":{"114":{"exemption":97000,"exemption_70":145500,"std_single":131000,"std_married":262000,"salary_sp":218000,"disability_sp":218000,"brackets":[590000,1330000,2660000,4980000],"prog_diff":[0,41300,147700,413700,911700],"basic_living":213000,"basic_living_status":"公告","exemption_minor_child":97000,"social_ins_uncapped":0},"115":{"exemption":101000,"exemption_70":151500,"std_single":136000,"std_married":272000,"salary_sp":227000,"disability_sp":227000,"brackets":[610000,1380000,2770000,5190000],"prog_diff":[0,42700,153100,430100,949100],"basic_living":220000,"basic_living_status":"公告","exemption_minor_child":151500,"social_ins_uncapped":1}},"same_both_years":{"rates":[0.05,0.12,0.2,0.3,0.4],"savings_sp":270000,"ltc_sp":180000,"rent_sp":180000,"edu_sp_per_student":25000,"preschool_first":150000,"preschool_next":225000,"insurance_cap_per_person":24000,"mortgage_interest_cap":300000,"donation_cap_ratio":0.2,"political_cap_ratio":0.2,"political_cap":200000,"royalty_exempt":180000,"rent_expense_ratio":0.43,"div_credit_rate":0.085,"div_credit_cap":80000,"div_separate_rate":0.28,"rc_rate_limit":0.2,"amt_exemption":7500000,"amt_rate":0.2,"amt_overseas_threshold":1000000,"amt_death_insurance_exempt":37400000,"nhi_rate":0.0211,"nhi_threshold":20000,"nhi_cap":10000000},"checked":"2026-12-02"};
  function make(T) {
    var S = T.same_both_years, RP = S.rates.map(function (r) { return Math.round(r * 100); });
    function Y(y) { return T.years[String(y)]; }
    function rh(num, den) { return Math.floor((num * 2 + den) / (den * 2)); }
    function mulR(x, rate) { var k = Math.round(rate * 10000); return rh(x * k, 10000); }
    function prog(net, y) {
      var lims = Y(y).brackets.concat([Infinity]), t = 0, lo = 0;
      for (var i = 0; i < RP.length; i++) {
        if (net <= lims[i]) return [rh(t + (net - lo) * RP[i], 100), RP[i]];
        t += (lims[i] - lo) * RP[i]; lo = lims[i];
      }
    }
    function nn(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.round(v) : 0; }
    function calc(year, persons, hh) {
      var y = String(year) === "114" ? 114 : 115, P = Y(y); hh = hh || {};
      var ps = persons.slice(0, 6).map(function (p, i) {
        return { _idx: i, inc: i === 0 ? true : !!p.inc, age70: !!p.age70, minor: !!p.minor, dis: !!p.dis,
          wage: nn(p.wage), int: nn(p.int), div: nn(p.div), oth: nn(p.oth) };
      }).filter(function (p) { return p.inc; });
      var married = persons.length > 1 && !!persons[1].inc;
      var me = ps[0], spouse = married ? ps[1] : null;
      ps.forEach(function (p) {
        p.wn = p.wage - Math.min(p.wage, P.salary_sp);
        p.nondiv = p.wn + p.int + p.oth;
        p.ex = p.age70 ? P.exemption_70 : ((p.minor && p._idx >= 2) ? P.exemption_minor_child : P.exemption);
        p.disd = p.dis ? P.disability_sp : 0;
      });
      var sum = function (f) { return ps.reduce(function (a, p) { return a + f(p); }, 0); };
      var ND = sum(function (p) { return p.nondiv; }), DIV = sum(function (p) { return p.div; }), INT = sum(function (p) { return p.int; });
      var EX = sum(function (p) { return p.ex; }), DIS = sum(function (p) { return p.disd; });
      var std = married ? P.std_married : P.std_single, SAV = Math.min(INT, S.savings_sp), ITEM = nn(hh.item_total);
      var GD = Math.max(std, ITEM), BLT = P.basic_living * ps.length;
      var BL = Math.max(0, BLT - (EX + GD + SAV + DIS));
      var CR = Math.min(mulR(DIV, S.div_credit_rate), S.div_credit_cap), SEPT = mulR(DIV, S.div_separate_rate);
      var results = {}, info = {};
      ["M", "S"].forEach(function (dm) {
        var divIn = dm === "M" ? DIV : 0, whole = ND + divIn - EX - GD - SAV - DIS - BL;
        var opts = [["m0", null]];
        if (married) opts.push(["s1", me], ["s2", spouse]);
        opts.forEach(function (o) {
          var sep = o[1], rest, part = 0;
          if (!sep) rest = Math.max(0, whole);
          else { part = Math.max(0, sep.wn - sep.ex); rest = Math.max(0, whole - part); }
          var r1 = prog(rest, y), r2 = sep ? prog(part, y) : [0, 0];
          var gen = r1[0] + r2[0] + (dm === "S" ? SEPT : 0);
          results[o[0] + dm] = gen - (dm === "M" ? CR : 0);
          info[o[0] + dm] = { rest: rest, part: part, rate: r1[1], partRate: r2[1], general: gen, deduction: GD, itemizedUsed: ITEM > std };
        });
      });
      var best = Infinity, bestKey = null;
      Object.keys(results).forEach(function (k) { if (results[k] < best) { best = results[k]; bestKey = k; } });
      return { results: results, info: info, best: best, bestKey: bestKey, married: married,
        totals: { EX: EX, std: std, GD: GD, SAV: SAV, DIS: DIS, BLT: BLT, BL: BL, CR: CR, SEPT: SEPT, DIV: DIV, ND: ND, n: ps.length } };
    }
    return { calc: calc, P: T };
  }
  var api = T ? make(T) : { make: make };
  if (typeof module !== "undefined" && module.exports) module.exports = make;
  else root.SumpanIncomeTax = api;
})(this);
