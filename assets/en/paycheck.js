/* Sumpan paycheck engine. Pure functions, no DOM. Works in the browser (window.SumpanPay) and in Node (module.exports).
   Federal: IRS Pub. 15-T percentage method for automated payroll systems, 2020-or-later Form W-4 (Worksheet 1A).
   States: each state's published employer withholding method (see the data file for sources). */
(function (root) {
  "use strict";
  var r2 = function (x) { return Math.round(x * 100) / 100; };

  /* Progressive table: rows = [[over, rate]] (cumulative) or [[over, rate, plus]] (explicit "plus" amount). */
  function table(rows, x) {
    if (x <= 0) return 0;
    var tax = 0, i;
    for (i = rows.length - 1; i >= 0; i--) {
      if (x > rows[i][0]) {
        if (rows[i].length > 2) return rows[i][2] + rows[i][1] * (x - rows[i][0]);
        break;
      }
    }
    // cumulative
    for (var j = 0; j < rows.length; j++) {
      var lo = rows[j][0], hi = j + 1 < rows.length ? rows[j + 1][0] : Infinity;
      if (x <= lo) break;
      tax += rows[j][1] * (Math.min(x, hi) - lo);
    }
    return tax;
  }

  /* Pub 15-T annual percentage-method schedule built from the year's brackets and standard deduction. */
  function fedSchedule(fed, status, step2) {
    var br = fed.brackets[status], start;
    if (step2) {
      start = fed.std[status] / 2;
      return [[0, 0]].concat(br.map(function (b) { return [start + b[0] / 2, b[1]]; }));
    }
    start = fed.std[status] - fed.adj[status];
    return [[0, 0]].concat(br.map(function (b) { return [start + b[0], b[1]]; }));
  }

  function federal(D, i, fedWages) {
    var fed = D.fed, n = i.periods, w4 = i.w4 || {};
    var adjWage = fedWages + (w4.otherIncome || 0) - (w4.deductions || 0) - (w4.step2 ? 0 : fed.adj[i.status]);
    adjWage = Math.max(0, adjWage);
    var sched = fed.tables && fed.tables[i.status] ? fed.tables[i.status][w4.step2 ? "step2" : "std"] : fedSchedule(fed, i.status, w4.step2);
    var tentative = table(sched, adjWage) / n;
    var per = Math.max(0, tentative - (w4.credits || 0) / n) + (w4.extra || 0);
    return { adjWage: adjWage, perPeriod: r2(per), annual: r2(per) * n };
  }

  function stateIncome(S, i, w) {
    // w: { taxable: gross - pre-tax 401k - section 125, gross, s125 }
    var t = S.tax, st = i.stateOpt || {}, status = i.status, base, tax = 0, steps = [];
    if (!t || t.type === "none") return { annual: 0, steps: steps };
    if (t.type === "flat") {
      base = t.base === "gross125" ? w.gross - w.s125 : w.taxable;
      var allow = 0;
      if (t.allowance) { var a = st.allow != null ? st.allow : t.defaultAllow[status]; allow += a * t.allowance; }
      if (t.allowance2) allow += (st.allow2 || 0) * t.allowance2;
      if (t.std) allow += t.std[status];
      tax = Math.max(0, base - allow) * t.rate;
      steps.push(["Wages subject to " + S.abbr + " tax", base]);
      if (allow) steps.push(["Minus allowances and deductions", -allow]);
      steps.push(["Times " + (t.rate * 100).toFixed(2).replace(/0$/, "") + "%", tax]);
    } else if (t.type === "pct") {           // Arizona: employee elects a percentage on Form A-4
      var p = st.pct != null ? st.pct : t.defaultPct;
      tax = w.taxable * p;
      steps.push(["Federal taxable wages × " + (p * 100).toFixed(1) + "% (Form A-4)", tax]);
    } else if (t.type === "ca") {            // California EDD Method B
      var allowCA = st.allow != null ? st.allow : t.defaultAllow[status];
      var key = status === "mfj" ? (allowCA >= 2 ? "mfj2" : "mfj01") : status;
      if (w.taxable <= t.lie[key]) { steps.push(["Wages at or below the low-income exemption (" + fmt(t.lie[key]) + ")", 0]); return { annual: 0, steps: steps }; }
      base = w.taxable - (st.estDed || 0) * t.estDed - t.std[key];
      var gross = table(t.rates[status === "mfj" ? "mfj" : status], Math.max(0, base));
      tax = Math.max(0, gross - allowCA * t.credit);
      steps.push(["Taxable wages minus standard deduction (" + fmt(t.std[key]) + ")", base]);
      steps.push(["Tax from Method B table", gross]);
      steps.push(["Minus " + allowCA + " exemption allowance(s) × " + fmt(t.credit), -allowCA * t.credit]);
    } else if (t.type === "ny") {            // New York NYS-50-T exact calculation method
      var allowNY = st.allow != null ? st.allow : t.defaultAllow[status];
      var k = status === "mfj" ? "married" : "single";
      base = Math.max(0, w.taxable - t.deduction[k] - allowNY * t.exemption);
      tax = table(t.rates[k], base);
      steps.push(["Wages minus deduction allowance (" + fmt(t.deduction[k]) + ") and " + allowNY + " exemption(s)", base]);
      steps.push(["Tax from NYS-50-T table", tax]);
    }
    return { annual: Math.max(0, tax), steps: steps };
  }

  function payrollExtras(S, D, w, opt, n) {
    return (S.payroll || []).filter(function (p) { return !(p.exemptOpt && opt[p.exemptOpt]); }).map(function (p) {
      var full = p.base === "gross" ? w.gross : p.base === "noK401" ? w.gross - w.s125 - w.k401 : w.gross - w.s125;
      var cap = p.cap === "ss" ? D.fica.ssBase : p.cap || 0, base = cap ? Math.min(full, cap) : full;
      var amt = base * p.rate;
      if (p.max != null) amt = Math.min(amt, p.max);
      if (p.weekly != null) amt = Math.min(amt, p.weekly * 52);
      var per = full / n, firstCheck = (cap ? Math.min(per, cap) : per) * p.rate;
      return { name: p.name, annual: amt, note: p.note || "", first: firstCheck, cap: cap && full > cap ? cap : 0,
        capPeriod: cap && full > cap ? Math.ceil(cap / per) : 0 };
    });
  }

  function fmt(n) { return "$" + Math.round(n).toLocaleString("en-US"); }

  function calc(DATA, i) {
    var D = DATA.years[i.year], S = D.states[i.state];
    if (!D || !S) throw new Error("unknown year/state");
    var n = [52, 26, 24, 12].indexOf(+i.periods) >= 0 ? +i.periods : 26, gross = Math.max(0, i.gross || 0);
    var k401 = Math.min(Math.max(0, i.k401 || 0), gross), s125 = Math.min(Math.max(0, i.s125 || 0), gross - k401);
    var after = Math.max(0, i.afterTax || 0);
    var fedWages = gross - k401 - s125, ficaWages = gross - s125;
    i = Object.assign({}, i, { periods: n });
    var fed = federal(D, i, fedWages);
    var ss = Math.min(ficaWages, D.fica.ssBase) * D.fica.ss;
    var med = ficaWages * D.fica.med + Math.max(0, ficaWages - D.fica.addlThreshold) * D.fica.addl;
    var w = { taxable: S.tax && S.tax.k401Taxable ? gross - s125 : fedWages, gross: gross, s125: s125, k401: k401 };
    var sti = stateIncome(S, i, w);
    var extras = payrollExtras(S, D, w, i.stateOpt || {}, n);
    var extraTotal = extras.reduce(function (a, e) { return a + e.annual; }, 0);
    var stateAnnual = r2(sti.annual / n) * n;          // states withhold per paycheck; round per period like payroll
    var lines = [
      { key: "fed", name: "Federal income tax", annual: fed.annual },
      { key: "ss", name: "Social Security (6.2%)", annual: ss },
      { key: "med", name: "Medicare (1.45%" + (ficaWages > D.fica.addlThreshold ? " + 0.9%" : "") + ")", annual: med },
      { key: "state", name: S.name + " income tax", annual: stateAnnual, none: !S.tax || S.tax.type === "none" }
    ];
    extras.forEach(function (e) { lines.push({ key: "x", name: e.name, annual: e.annual, note: e.note, cap: e.cap, capPeriod: e.capPeriod }); });
    var taxes = lines.reduce(function (a, l) { return a + l.annual; }, 0);
    var net = gross - k401 - s125 - after - taxes;
    // A paycheck early in the year, before any wage cap is reached and before the extra 0.9% Medicare starts
    var capped = ficaWages > D.fica.ssBase || ficaWages > D.fica.addlThreshold || extras.some(function (e) { return e.cap; });
    // first paycheck of the year: caps apply to that single check's wages
    var fw1 = ficaWages / n;
    var early = (gross - k401 - s125 - after - fed.annual - stateAnnual) / n - Math.min(fw1, D.fica.ssBase) * D.fica.ss - fw1 * D.fica.med -
      Math.max(0, fw1 - D.fica.addlThreshold) * D.fica.addl - extras.reduce(function (a, e) { return a + e.first; }, 0);
    return {
      early: capped ? early : null, headline: capped ? early : net / n,
      gross: gross, periods: n, k401: k401, s125: s125, afterTax: after,
      fedWages: fedWages, ficaWages: ficaWages, fedAdjWage: fed.adjWage,
      lines: lines, taxes: taxes, net: net, perPeriod: net / n,
      ssCapHit: ficaWages > D.fica.ssBase ? Math.ceil(D.fica.ssBase / (ficaWages / n)) : 0,
      stateSteps: sti.steps, stale: S.stale || null
    };
  }

  var api = { calc: calc, table: table, fedSchedule: fedSchedule };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SumpanPay = api;
})(this);
