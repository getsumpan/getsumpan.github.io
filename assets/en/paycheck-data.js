/* Tax figures for the Sumpan paycheck calculator. Every number cites an official source (see SOURCES).
   Check list and update steps: ops/runbooks/us-paycheck-update.md. Last verified: 2026-11-30. */
(function (root) {
  "use strict";
  var SOURCES = {
    irs2026: { t: "IRS Rev. Proc. 2025-32 (tax year 2026) and IR-2025-103", u: "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill" },
    irs2027: { t: "IRS Rev. Proc. 2026-35 (tax year 2027) and IR-2026-133", u: "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts" },
    p15t: { t: "IRS Publication 15-T, Worksheet 1A (percentage method, 2020 or later Form W-4)", u: "https://www.irs.gov/publications/p15t" },
    ssa: { t: "Social Security wage base $184,500 (2026), $192,300 (2027)", u: "https://www.ssa.gov/oact/cola/cbb.html" },
    ca: { t: "California EDD, 2026 Method B withholding schedules", u: "https://edd.ca.gov/siteassets/files/pdf_pub_ctr/26methb.pdf" },
    ca27: { t: "California EDD, 2027 Method B withholding schedules", u: "https://edd.ca.gov/siteassets/files/pdf_pub_ctr/27methb.pdf" },
    caSdi: { t: "California EDD, SDI rate 1.3% (2026), 1.4% (2027), no wage limit", u: "https://edd.ca.gov/en/payroll_taxes/rates_and_withholding/" },
    pa: { t: "Pennsylvania Department of Revenue, employer withholding (3.07%)", u: "https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/employer-withholding" },
    paUc: { t: "Pennsylvania L&I, employee UC withholding 0.07% of total wages", u: "https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/employee-withholding" },
    il: { t: "Illinois Department of Revenue, IL-700-T (4.95%; $2,925 per IL-W-4 line 1 allowance)", u: "https://tax.illinois.gov/forms/withholding/currentyear/il-700-t-withholding-guide-tables.html" },
    az: { t: "Arizona Department of Revenue, Form A-4 withholding percentages (default 2.0%)", u: "https://azdor.gov/individual-income-tax-information/withholding-tax-individual" },
    waPfml: { t: "Washington ESD, Paid Family & Medical Leave premium (1.13% in 2026, employee 71.43%; 1.2% in 2027, employee 70.7%)", u: "https://esd.wa.gov/about-us/news-release/2026/paid-family-medical-leave-premium-rate-increases-12-2027" },
    waCares: { t: "Washington WA Cares Fund premium 0.58% of gross wages, no cap", u: "https://paidleave.wa.gov/estimate-your-paid-leave-payments/" },
    akUi: { t: "Alaska DOL, 2026 employee UI rate 0.50% up to $54,200; 401(k) deferrals are not UI wages", u: "https://labor.alaska.gov/estax/2026-experience-rates.html" }
  };

  function noTax(name, abbr, slug, extra) {
    var s = { name: name, abbr: abbr, slug: slug, tax: { type: "none" }, payroll: [], src: [] };
    for (var k in extra || {}) s[k] = extra[k];
    return s;
  }

  function states(y) {
    var y27 = y === 2027;
    var caTax = y27 ? {
      type: "ca", src: "ca27",                     // EDD 27methb.pdf, annual payroll period
      lie: { s: 19528, mfj01: 19528, mfj2: 39056, hoh: 39056 },
      std: { s: 5900, mfj01: 5900, mfj2: 11800, hoh: 11800 },
      estDed: 1000, credit: 173.80, defaultAllow: { s: 1, mfj: 2, hoh: 1 },
      rates: {
        s: [[0, .011, 0], [11456, .022, 126.02], [27157, .044, 471.44], [42861, .066, 1162.42], [59498, .088, 2260.46], [75197, .1023, 3641.97],
          [384109, .1133, 35243.67], [460927, .1243, 43947.15], [768213, .1353, 82142.80], [1000000, .1463, 113503.58]],
        mfj: [[0, .011, 0], [22912, .022, 252.03], [54314, .044, 942.87], [85722, .066, 2324.82], [118996, .088, 4520.90], [150394, .1023, 7283.92],
          [768218, .1133, 70487.32], [921854, .1243, 87894.28], [1000000, .1353, 97607.83], [1536426, .1463, 170186.27]],
        hoh: [[0, .011, 0], [22927, .022, 252.20], [54316, .044, 942.76], [70018, .066, 1633.65], [86654, .088, 2731.63], [102356, .1023, 4113.41],
          [522385, .1133, 47082.38], [626864, .1243, 58919.85], [1000000, .1353, 105300.65], [1034000, .1463, 109900.85]]
      }
    } : {
      type: "ca", src: "ca",                       // EDD 26methb.pdf, annual payroll period
      lie: { s: 18896, mfj01: 18896, mfj2: 37791, hoh: 37791 },
      std: { s: 5706, mfj01: 5706, mfj2: 11412, hoh: 11412 },
      estDed: 1000, credit: 168.30, defaultAllow: { s: 1, mfj: 2, hoh: 1 },
      rates: {
        s: [[0, .011, 0], [11079, .022, 121.87], [26264, .044, 455.94], [41452, .066, 1124.21], [57542, .088, 2186.15], [72724, .1023, 3522.17],
          [371479, .1133, 34084.81], [445771, .1243, 42502.09], [742953, .1353, 79441.81], [1000000, .1463, 114220.27]],
        mfj: [[0, .011, 0], [22158, .022, 243.74], [52528, .044, 911.88], [82904, .066, 2248.42], [115084, .088, 4372.30], [145448, .1023, 7044.33],
          [742958, .1133, 68169.60], [891542, .1243, 85004.17], [1000000, .1353, 98485.50], [1485906, .1463, 164228.58]],
        hoh: [[0, .011, 0], [22173, .022, 243.90], [52530, .044, 911.75], [67716, .066, 1579.93], [83805, .088, 2641.80], [98990, .1023, 3978.08],
          [505208, .1133, 45534.18], [606251, .1243, 56982.35], [1000000, .1353, 105925.35], [1010417, .1463, 107334.77]]
      }
    };
    return {
      AK: noTax("Alaska", "AK", "alaska", { payroll: [{ name: "Alaska unemployment insurance (0.5%)", rate: .005, cap: 54200, base: "noK401", src: "akUi" }], src: ["akUi"],
        stale: y27 ? "Alaska has not published its 2027 rates yet, so the 2026 employee rate (0.5%) and wage base ($54,200) are used." : null }),
      AZ: { name: "Arizona", abbr: "AZ", slug: "arizona", tax: { type: "pct", defaultPct: .02, choices: [0, .005, .01, .015, .02, .025, .03, .035] }, payroll: [], src: ["az"] },
      CA: { name: "California", abbr: "CA", slug: "california", tax: caTax,
        payroll: [{ name: "California SDI (" + (y27 ? "1.4" : "1.3") + "%)", rate: y27 ? .014 : .013, src: "caSdi" }], src: [y27 ? "ca27" : "ca", "caSdi"] },
      FL: noTax("Florida", "FL", "florida"),
      IL: { name: "Illinois", abbr: "IL", slug: "illinois", tax: { type: "flat", rate: .0495, allowance: 2925, allowance2: 1000, defaultAllow: { s: 1, mfj: 2, hoh: 1 } }, payroll: [], src: ["il"],
        stale: y27 ? "Illinois has not published its 2027 exemption amount yet, so the 2026 amount ($2,925) is used." : null },
      NV: noTax("Nevada", "NV", "nevada"),
      NH: noTax("New Hampshire", "NH", "new-hampshire"),
      PA: { name: "Pennsylvania", abbr: "PA", slug: "pennsylvania", tax: { type: "flat", rate: .0307, k401Taxable: true },
        payroll: [{ name: "PA unemployment insurance (0.07%)", rate: .0007, base: "gross", src: "paUc" }], src: ["pa", "paUc"] },
      SD: noTax("South Dakota", "SD", "south-dakota"),
      TN: noTax("Tennessee", "TN", "tennessee"),
      TX: noTax("Texas", "TX", "texas"),
      WA: noTax("Washington", "WA", "washington", { payroll: [
        { name: "WA Paid Family & Medical Leave", rate: y27 ? .012 * .707 : .0113 * .7143, cap: "ss", base: "gross", src: "waPfml" },
        { name: "WA Cares Fund (0.58%)", rate: .0058, base: "gross", exemptOpt: "waCaresExempt", src: "waCares" }], src: ["waPfml", "waCares"] }),
      WY: noTax("Wyoming", "WY", "wyoming")
    };
  }

  var DATA = {
    sources: SOURCES,
    k401Limit: { 2026: 24500, 2027: 25500 },     // IRS IR-2025-111, IR-2026-136 (before catch-up contributions)
    defaultYear: 2026,
    years: {
      2026: {
        fed: {
          src: ["irs2026", "p15t"],
          std: { s: 16100, mfj: 32200, hoh: 24150 },
          adj: { s: 8600, mfj: 12900, hoh: 8600 },
          brackets: {
            s: [[0, .10], [12400, .12], [50400, .22], [105700, .24], [201775, .32], [256225, .35], [640600, .37]],
            mfj: [[0, .10], [24800, .12], [100800, .22], [211400, .24], [403550, .32], [512450, .35], [768700, .37]],
            hoh: [[0, .10], [17700, .12], [67450, .22], [105700, .24], [201750, .32], [256200, .35], [640600, .37]]
          }
        },
        fica: { ss: .062, ssBase: 184500, med: .0145, addl: .009, addlThreshold: 200000 },
        states: states(2026)
      },
      2027: {
        fed: {
          src: ["irs2027", "p15t"],
          note: "2027 federal figures use the IRS's final 2027 brackets and standard deduction. As of December 2026, the 2027 Publication 15-T is still a draft that shows 2026 figures as placeholders, so the 2026 W-4 adjustment amounts are used ($8,600, or $12,900 if married filing jointly). We'll recheck when the final version is out.",
          std: { s: 16600, mfj: 33200, hoh: 24925 },
          adj: { s: 8600, mfj: 12900, hoh: 8600 },
          brackets: {
            s: [[0, .10], [12800, .12], [52025, .22], [109125, .24], [208325, .32], [264550, .35], [661375, .37]],
            mfj: [[0, .10], [25600, .12], [104050, .22], [218250, .24], [416650, .32], [529100, .35], [793650, .37]],
            hoh: [[0, .10], [18250, .12], [69650, .22], [109100, .24], [208300, .32], [264550, .35], [661350, .37]]
          }
        },
        fica: { ss: .062, ssBase: 192300, med: .0145, addl: .009, addlThreshold: 200000 },
        states: states(2027)
      }
    }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = DATA; else root.SumpanPayData = DATA;
})(this);
