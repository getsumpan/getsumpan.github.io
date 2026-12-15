(function () {
  "use strict";
  var P = window.SumpanPay, DATA = window.SumpanPayData, $ = function (id) { return document.getElementById(id); };
  var f = $("pf"), KEY = "sumpan-pay-v1", PAGE_STATE = document.body.getAttribute("data-state") || "";
  var FREQ = { 52: "weekly", 26: "every two weeks", 24: "twice a month", 12: "monthly" };
  var STATUS = { s: "single", mfj: "married filing jointly", hoh: "head of household" };

  // "$60,000", "60000", "60k" and "1.2m" all work; anything else counts as 0
  function parse(s) {
    s = String(s).replace(/[$\s]/g, "").toLowerCase(); var m = 1;
    if (s.indexOf(",") >= 0) { if (!/^\d{1,3}(,\d{3})+(\.\d+)?[km]?$/.test(s)) return 0; s = s.replace(/,/g, ""); }
    if (!/^\d*\.?\d+[km]?$|^\d+\.[km]?$/.test(s)) return 0;
    if (/k$/.test(s)) { m = 1e3; s = s.slice(0, -1); } else if (/m$/.test(s)) { m = 1e6; s = s.slice(0, -1); }
    var v = s === "" ? 0 : Number(s) * m; return isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0;
  }
  function int(s) { return Math.min(Math.floor(parse(s)), 99); }
  var INTS = ["caAllow", "caEst", "ilAllow", "ilAllow2"], NUMS = ["amount", "hours", "k401", "health", "after", "credits", "other", "ded", "extra"];
  function checkFields() {
    NUMS.concat(INTS).forEach(function (k) {
      var v = f[k].value, wrong = bad(v) || (INTS.indexOf(k) >= 0 && String(v).trim() !== "" && !/^\s*\d+\s*$/.test(v)) || (k === "k401" && parse(v) > 100);
      f[k].setAttribute("aria-invalid", wrong ? "true" : "false");
    });
    var any = NUMS.concat(INTS).some(function (k) { return k !== "amount" && f[k].getAttribute("aria-invalid") === "true"; });
    $("fields-msg").hidden = !any;
  }
  function bad(s) { s = String(s).trim(); return s !== "" && s !== "0" && parse(s) === 0; }
  function cents(n) { return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dollars(n) { return (n < 0 ? "−$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US"); }
  function radio(name) { var x = f.querySelector('input[name="' + name + '"]:checked'); return x ? x.value : ""; }
  function setRadio(name, v) { var x = f.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (x) x.checked = true; }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }

  // state list
  var codes = Object.keys(DATA.years[DATA.defaultYear].states).sort(function (a, b) {
    return DATA.years[DATA.defaultYear].states[a].name < DATA.years[DATA.defaultYear].states[b].name ? -1 : 1; });
  codes.forEach(function (c) { var o = el("option", DATA.years[DATA.defaultYear].states[c].name); o.value = c; f.state.appendChild(o); });

  // restore saved numbers (only in this browser)
  var FIELDS = ["amount", "hours", "freq", "k401", "health", "after", "credits", "other", "ded", "extra", "caAllow", "caEst", "ilAllow", "ilAllow2", "azPct"];
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { saved = null; }
  // after New Year, open the new tax year by default (pay date decides the year); a saved year only counts in the year it was saved
  var nowY = new Date().getFullYear(), yrs = Object.keys(DATA.years).map(Number).filter(function (y) { return y <= nowY; });
  if (yrs.length) setRadio("year", String(Math.max.apply(null, yrs)));   // latest year with data, not after this year
  if (saved && typeof saved === "object") {
    if (saved.savedIn !== nowY && !(saved.savedIn === undefined && nowY < 2027)) delete saved.year;   // old saves (no savedIn) still count in 2026
    FIELDS.forEach(function (k) { if (k !== "freq" && k !== "azPct" && typeof saved[k] === "string" && f[k]) f[k].value = saved[k].slice(0, 20); });
    var OK = { pay: ["year", "hour"], status: ["s", "mfj", "hoh"], year: ["2026", "2027"] };
    Object.keys(OK).forEach(function (k) { if (OK[k].indexOf(saved[k]) >= 0) setRadio(k, saved[k]); });
    ["freq", "azPct"].forEach(function (k) { if ([].some.call(f[k].options, function (o) { return o.value === saved[k]; })) f[k].value = saved[k]; else f[k].selectedIndex = k === "freq" ? 1 : 4; });
    if (saved.step2) f.step2.checked = true;
    if (saved.waEx) f.waEx.checked = true;
    if (!PAGE_STATE && saved.state && DATA.years[DATA.defaultYear].states[saved.state]) f.state.value = saved.state;
  }
  if (["k401", "health", "after", "credits", "other", "ded", "extra", "caEst", "ilAllow2"].some(function (k) { return parse(f[k].value) > 0; }) ||
      f.step2.checked || f.waEx.checked || f.caAllow.value !== "" || f.ilAllow.value !== "" || f.azPct.value !== "0.02") $("more").open = true;
  if (PAGE_STATE) f.state.value = PAGE_STATE; else if (!saved || !saved.state) f.state.value = "CA";
  // a link like ?year=2027 (e.g. from the 2027 Quick Sheet) opens that tax year, ahead of the saved choice
  var qYear = /[?&]year=(\d{4})(?:&|#|$)/.exec(location.search);
  if (qYear && DATA.years[qYear[1]]) setRadio("year", qYear[1]);
  // a link like ?salary=75000 (from a salary page) opens that annual salary
  var qSal = /[?&]salary=(\d{4,7})(?:&|#|$)/.exec(location.search);
  // the salary page shows single, paid every two weeks, so start from the same choices
  if (qSal) { setRadio("pay", "year"); setRadio("status", "s"); f.freq.value = "26"; f.amount.value = (+qSal[1]).toLocaleString("en-US"); }
  // drop the parameters (and any others, such as utm tags) so a later manual choice survives a reload
  if (qYear || qSal) try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* ignore */ }

  function inputs(over) {
    var year = over && over.year || +radio("year") || DATA.defaultYear, periods = +f.freq.value, hourly = radio("pay") === "hour";
    var gross = hourly ? parse(f.amount.value) * Math.min(parse(f.hours.value), 100) * 52 : parse(f.amount.value);
    if (over && over.gross != null) gross = over.gross;
    var state = over && over.state || f.state.value;
    var pct = Math.min(parse(f.k401.value), 100);
    return {
      year: year, state: state, periods: periods, status: radio("status") || "s", gross: gross,
      k401: gross * pct / 100, s125: parse(f.health.value) * periods, afterTax: parse(f.after.value) * periods,
      w4: { step2: f.step2.checked, credits: parse(f.credits.value), otherIncome: parse(f.other.value), deductions: parse(f.ded.value), extra: parse(f.extra.value) },
      stateOpt: state === "CA" ? { allow: f.caAllow.value === "" ? null : int(f.caAllow.value), estDed: int(f.caEst.value) }
        : state === "IL" ? { allow: f.ilAllow.value === "" ? null : int(f.ilAllow.value), allow2: int(f.ilAllow2.value) }
        : state === "AZ" ? { pct: +f.azPct.value } : state === "WA" ? { waCaresExempt: f.waEx.checked } : {}
    };
  }

  var COLORS = { fed: "var(--bead)", ss: "var(--bead-b)", med: "var(--bead-b)", state: "var(--warn)", x: "var(--muted)" };
  var last = null;

  function render() {
    var hourly = radio("pay") === "hour";
    $("hours-row").hidden = !hourly;
    $("amount-l").textContent = hourly ? "Hourly wage" : "Annual salary";
    $("raise-l").textContent = hourly ? "New hourly wage" : "New annual salary";
    $("raise").placeholder = hourly ? "e.g. 25" : "e.g. 65,000";
    var big = hourly && parse(f.amount.value) > 1000;
    $("amount-msg").textContent = big ? "That looks like a yearly salary, not an hourly wage. Switch to Salary above?" : "We couldn't read that number. Try something like 60000 or 60k.";
    var amb = !hourly && /^\s*\$?\d{1,3}(\.\d{3})+\s*$/.test(f.amount.value);
    if (amb) $("amount-msg").textContent = "Did you mean " + f.amount.value.trim().replace(/\./g, ",") + "? Use commas, not periods, for thousands.";
    $("amount-msg").hidden = !(big || amb || bad(f.amount.value));
    checkFields();
    var st = f.state.value;
    $("opt-ca").hidden = st !== "CA"; $("opt-il").hidden = st !== "IL"; $("opt-az").hidden = st !== "AZ"; $("opt-wa").hidden = st !== "WA";
    var s = {}; FIELDS.forEach(function (k) { s[k] = f[k].value; });
    s.pay = radio("pay"); s.status = radio("status"); s.year = radio("year"); s.step2 = f.step2.checked; s.waEx = f.waEx.checked; s.state = st; s.savedIn = new Date().getFullYear();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: nothing saved */ }

    var i = inputs(), r = P.calc(DATA, i), n = r.periods;
    last = { i: i, r: r };
    var S = DATA.years[i.year].states[st];
    $("r-cap").textContent = "Take-home pay, " + FREQ[n] + " · " + S.name + " · " + i.year;
    if (!r.gross) {
      $("r-net").textContent = "$0"; $("r-sum").textContent = hourly ? "Enter your hourly wage and hours per week." : "Enter your annual salary.";
      $("r-bar").replaceChildren(); $("r-rows").replaceChildren(); $("r-notes").replaceChildren(); $("cmp").replaceChildren(); $("yoy").hidden = true; return;
    }
    var share = r.taxes / r.gross;
    if (r.early != null) {
      $("r-cap").textContent = "Take-home pay early in " + i.year + ", " + FREQ[n] + " · " + S.name;
      $("r-net").textContent = cents(r.early);
      $("r-sum").textContent = "Later paychecks change once you pass a wage cap (see the notes below). Averaged over the year: " + cents(r.perPeriod) +
        " per paycheck, " + dollars(r.net) + " a year. Taxes take " + Math.round(share * 100) + "% of your gross pay.";
    } else {
      $("r-net").textContent = cents(r.perPeriod);
      $("r-sum").textContent = dollars(r.net) + " a year after taxes and deductions. " + (share > 1 ? "Taxes and withholding are more than your gross pay." :
        "Taxes take " + Math.round(share * 100) + "% of your gross pay") + " (" + cents(r.gross / n) + " per paycheck before anything comes out).";
    }

    // stacked bar: what happens to each paycheck dollar
    var bar = $("r-bar"); bar.replaceChildren();
    var segs = [{ v: r.net, c: "var(--jade)", t: "Take-home" }].concat(r.lines.filter(function (l) { return l.annual > 0; })
      .map(function (l) { return { v: l.annual, c: COLORS[l.key], t: l.name }; }));
    if (r.k401 + r.s125 + r.afterTax > 0) segs.push({ v: r.k401 + r.s125 + r.afterTax, c: "var(--line)", t: "Your deductions" });
    segs.forEach(function (g) { if (g.v <= 0) return; var d = el("i"); d.style.flexGrow = String(g.v); d.style.background = g.c; d.title = g.t; bar.appendChild(d); });

    var tb = $("r-rows"); tb.replaceChildren();
    function row(name, a, cls, note) {
      var tr = el("tr", null, cls || ""), td = el("td", name); if (note) td.appendChild(el("small", note));
      tr.appendChild(td); tr.appendChild(el("td", cents(a / n), "n")); tr.appendChild(el("td", dollars(a), "n")); tb.appendChild(tr);
    }
    row("Gross pay", r.gross, "sum");
    if (r.k401) row("401(k) / pre-tax retirement", -r.k401);
    if (r.s125) row("Pre-tax health, dental, vision", -r.s125);
    r.lines.forEach(function (l) {
      if (l.none) { var tr = el("tr", null, "muted"); tr.appendChild(el("td", l.name)); var t2 = el("td", "none", "n"); t2.colSpan = 2; tr.appendChild(t2); tb.appendChild(tr); return; }
      row(l.name, -l.annual, "", l.note);
    });
    if (r.afterTax) row("After-tax deductions", -r.afterTax);
    row("Take-home pay", r.net, "sum");

    var notes = $("r-notes"); notes.replaceChildren();
    if (r.ssCapHit) notes.appendChild(el("li", "You pass the Social Security wage base (" + dollars(DATA.years[i.year].fica.ssBase) + ") around paycheck " + r.ssCapHit +
      " of " + n + ". After that, Social Security stops coming out and those paychecks are larger. The table shows yearly totals."));
    if (r.ficaWages > DATA.years[i.year].fica.addlThreshold) notes.appendChild(el("li", "Employers withhold an extra 0.9% Medicare on wages over $200,000, regardless of filing status. Your actual Additional Medicare Tax is settled on your tax return."));
    if (r.stale) notes.appendChild(el("li", r.stale));
    r.lines.forEach(function (l) { if (l.cap) notes.appendChild(el("li", l.name + " applies only to the first " + dollars(l.cap) +
      " of wages, around paycheck " + l.capPeriod + " of " + n + ". The table shows the yearly total; paychecks after that are larger.")); });
    var lim = DATA.k401Limit[i.year];
    if (lim && r.k401 > lim) notes.appendChild(el("li", "Your 401(k) amount (" + dollars(r.k401) + ") is above the IRS limit of " + dollars(lim) +
      " for " + i.year + ". People 50 and older can add catch-up contributions. Your plan will usually stop deferring at the limit."));
    if (i.w4.step2) notes.appendChild(el("li", "Step 2 checked: this job withholds as if it pays half of the household's standard deduction and brackets. The W-4 instructions say to check the box on the W-4 for each of the two jobs."));
    if (r.net < 0) notes.appendChild(el("li", "Your deductions and withholding add up to more than your pay. Check the per-paycheck amounts you entered.", "warn"));
    if (DATA.years[i.year].fed.note) notes.appendChild(el("li", DATA.years[i.year].fed.note));
    yoy(st);

    // calculation steps
    var steps = $("r-steps"); steps.replaceChildren();
    function step(t, v) { var tr = el("tr"); tr.appendChild(el("td", t)); tr.appendChild(el("td", typeof v === "number" ? dollars(v) : v)); steps.appendChild(tr); }
    step("Wages subject to federal income tax (gross minus pre-tax deductions)", r.fedWages);
    step("Adjusted annual wage after the W-4 adjustment (Pub. 15-T line 1i)", r.fedAdjWage);
    step("Federal income tax for the year", r.lines[0].annual);
    step("Wages subject to Social Security and Medicare (401(k) still counts)", r.ficaWages);
    r.stateSteps.forEach(function (s2) { step(s2[0], s2[1]); });

    // compare across states with the same inputs
    var cmp = $("cmp"); cmp.replaceChildren();
    var all = codes.map(function (c) { return { c: c, r: P.calc(DATA, inputs({ state: c })) }; }).sort(function (a, b) { return b.r.net - a.r.net; });
    all.forEach(function (x) {
      var li = el("li"), d = x.r.headline - r.headline, Sx = DATA.years[i.year].states[x.c];
      var a = el("a", Sx.name); a.href = (PAGE_STATE ? "../" : "") + Sx.slug + "/"; li.appendChild(a);
      li.appendChild(el("span", cents(x.r.headline), "n"));
      li.appendChild(el("span", x.c === st ? "you" : (Math.abs(d) < 0.005 ? "same" : (d > 0 ? "+" : "") + cents(d)), "d " + (d > 0.005 ? "up" : d < -0.005 ? "down" : "")));
      if (x.c === st) li.className = "me";
      cmp.appendChild(li);
    });
    whatIf();
  }

  // same pay, newest tax year vs the year before: how much more or less you take home each month, and which items cause it
  var YRS = Object.keys(DATA.years).map(Number).sort(), Y1 = YRS[YRS.length - 1], Y0 = YRS[YRS.length - 2];
  var WHY = { fed: "higher brackets and standard deduction", ss: "the wage base rises to " + (Y1 && DATA.years[Y1].fica.ssBase ? dollars(DATA.years[Y1].fica.ssBase) : "") };
  function pct(x) { return (Math.round(x * 1e5) / 1e3) + "%"; }
  function yoy(st) {
    var box = $("yoy");
    if (!Y0) { box.hidden = true; return; }
    var a = P.calc(DATA, inputs({ year: Y0, state: st })), b = P.calc(DATA, inputs({ year: Y1, state: st })), d = b.net - a.net;
    box.hidden = false;
    $("yoy-h").textContent = "Same pay in " + Y1 + " vs " + Y0;
    $("yoy-net").textContent = Math.abs(d) < 0.5 ? "About the same take-home pay in " + Y1 + "." :
      cents(Math.abs(d) / 12) + " " + (d > 0 ? "more" : "less") + " a month in " + Y1 + " (" + (d > 0 ? "+" : "") + dollars(d) + " a year).";
    $("yoy-sub").textContent = "Per paycheck, averaged over the year: " + cents(a.perPeriod) + " in " + Y0 + ", " + cents(b.perPeriod) + " in " + Y1 + ". Same pay, deductions and W-4 for both years.";
    var tb = $("yoy-rows"); tb.replaceChildren();
    var rows = b.lines.map(function (l) {
      var o = a.lines.filter(function (x) { return x.key === l.key && (l.key !== "x" || x.name.replace(/\s*\(.*\)$/, "") === l.name.replace(/\s*\(.*\)$/, "")); })[0];
      var nm = l.key === "x" && o && o.name !== l.name ? l.name.replace(/\s*\(.*\)$/, "") + " (" + (o.name.match(/\(([^)]*)\)$/) || [, ""])[1] + " → " + (l.name.match(/\(([^)]*)\)$/) || [, ""])[1] + ")" : l.name.replace(/\s*\(.*\)$/, "");
      var why = WHY[l.key] || (l.key === "state" ? "new " + Y1 + " withholding tables" : "");
      if (l.key === "x" && o && o.name === l.name) {       // rate change not in the item's name: show it from the data
        var pr = function (y) { return (DATA.years[y].states[st].payroll || []).filter(function (q) { return q.name === l.name; })[0]; }, p0 = pr(Y0), p1 = pr(Y1);
        if (p0 && p1 && p0.rate !== p1.rate) why = "employee rate " + pct(p0.rate) + " → " + pct(p1.rate) + " of wages";
      }
      return { name: nm, why: why, v: (o ? o.annual : 0) - l.annual };    // positive = less tax = more take-home
    });
    a.lines.forEach(function (o) {                      // an item that exists only in the older year (dropped later)
      if (!b.lines.some(function (l) { return l.key === o.key && l.name.replace(/\s*\(.*\)$/, "") === o.name.replace(/\s*\(.*\)$/, ""); }) && o.annual)
        rows.push({ name: o.name, why: "not withheld in " + Y1, v: o.annual });
    });
    rows = rows.filter(function (x) { return Math.abs(x.v) >= 0.005; });
    rows.forEach(function (x) {
      var tr = el("tr"), td = el("td", x.name); if (x.why) td.appendChild(el("small", x.why));
      tr.appendChild(td); tr.appendChild(el("td", (x.v > 0 ? "+" : "") + cents(x.v / 12), "n")); tr.appendChild(el("td", (x.v > 0 ? "+" : "") + dollars(x.v), "n")); tb.appendChild(tr);
    });
    if (!rows.length) { var tr = el("tr", null, "muted"), td = el("td", "No tax item changes for this pay."); td.colSpan = 3; tr.appendChild(td); tb.appendChild(tr); }
    var S1 = DATA.years[Y1].states[st];
    $("yoy-note").textContent = "Plus means more money in your paycheck. Rows are rounded, so they may not add up exactly. " + (S1.stale ? S1.stale + " " : "") + "Paychecks paid on or after January 1, " + Y1 + " use " + Y1 + " rules.";
  }

  function whatIf() {
    if (!last) return;
    var v = parse($("raise").value), out = $("raise-out");
    if (!v || !last.r.gross) { out.textContent = ""; return; }
    var hourly = radio("pay") === "hour", g = hourly ? v * Math.min(parse(f.hours.value), 100) * 52 : v;
    var r2 = P.calc(DATA, inputs({ gross: g })), d = r2.headline - last.r.headline, dg = (g - last.r.gross) / last.r.periods;
    out.textContent = "Take-home becomes " + cents(r2.headline) + " per paycheck (" + (d >= 0 ? "+" : "") + cents(d) + "). Of each extra $1 of gross pay you keep about " +
      (dg ? Math.round(d / dg * 100) : 0) + "¢.";
  }

  // switching salary <-> hourly converts the amount instead of reading 60,000 as an hourly wage
  var mode = radio("pay");
  f.addEventListener("change", function (e) {
    if (e.target.name !== "pay" || radio("pay") === mode) return;
    var a = parse(f.amount.value), h = Math.min(parse(f.hours.value), 100) || 40;
    if (a) f.amount.value = radio("pay") === "hour" ? (Math.round(a / (h * 52) * 100) / 100).toLocaleString("en-US") : Math.round(a * h * 52).toLocaleString("en-US");
    mode = radio("pay");
  });
  f.addEventListener("input", render);
  f.addEventListener("change", render);
  // on a state page, picking another state opens that state's page (title, URL and notes match); inputs carry over via the saved form
  f.state.addEventListener("change", function () {
    if (!PAGE_STATE || f.state.value === PAGE_STATE) return;
    var S = DATA.years[DATA.defaultYear].states[f.state.value]; if (!S) return;
    location.href = "../" + S.name.toLowerCase().replace(/[^a-z]+/g, "-") + "/";
  });
  f.addEventListener("submit", function (e) { e.preventDefault(); });
  $("raise").addEventListener("input", whatIf);
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    f.reset(); f.state.value = PAGE_STATE || "CA"; mode = radio("pay"); $("raise").value = ""; render();
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    $("clear-msg").textContent = "Cleared. Nothing is stored in this browser now.";
  });
  $("copy").addEventListener("click", function () {
    if (!last || !last.r.gross) { $("copy-msg").textContent = "Enter your pay first."; return; }
    var r = last.r, i = last.i, S = DATA.years[i.year].states[i.state], lines = r.lines.filter(function (l) { return !l.none; })
      .map(function (l) { return "- " + l.name + ": " + dollars(l.annual) + " a year"; }).join("\n");
    var txt = "My estimated " + i.year + " paycheck in " + S.name + " (" + STATUS[i.status] + ", paid " + FREQ[i.periods] + "):\n" +
      "- Gross pay: " + dollars(r.gross) + " a year\n" + (r.k401 ? "- Pre-tax 401(k): " + dollars(r.k401) + "\n" : "") + (r.s125 ? "- Pre-tax health: " + dollars(r.s125) + "\n" : "") +
      lines + "\n- Take-home: " + cents(r.headline) + " per paycheck" + (r.early != null ? " early in the year (" + cents(r.perPeriod) + " averaged over the year)" : "") + "\n\nEstimated with the Sumpan paycheck calculator (IRS Pub. 15-T percentage method). " +
      "Is this a reasonable estimate for my situation, and what could make my real paycheck different?";
    var done = function () { $("copy-msg").textContent = "Copied. Paste it into your own AI assistant. Nothing was sent anywhere."; };
    var fail = function () { $("copy-msg").textContent = "Your browser didn't allow copying. The summary is below; select it and copy."; var ta = $("copy-text"); ta.hidden = false; ta.value = txt; ta.select(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fail); else fail();
  });
  render();
})();
