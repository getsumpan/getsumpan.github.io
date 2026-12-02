/* 育兒補助一次算：純瀏覽器計算，不上傳。規格 plan/requirements/baby-benefits-g1-spec.md（RQ-05-G1 v1.2）。
 * 出處（2026-12-02 查核）：勞動部新聞 98846、84736 及擴大生育補助方案附件；就業保險法第 19-2 條；
 * 勞保局投保薪資分級表（115、116 年）；衛福部 1957 未滿二歲托育補助、延長二至三歲托育補助、教育部二歲以上未滿五歲育兒津貼；
 * 衛福部 fp-4660-50892-1、社家署育兒津貼線上申辦（發放至滿二歲含當月）。 */
(function (root) {
  "use strict";
  var P = {
    updated: "2026-12-02",
    birthTotal: 100000,                 // 生育給付＋生育補助，每胎合計（115-01-01 起出生）
    birthSubsidyFrom: 2026,             // 生育補助適用出生年起
    birthMonths: 2,                     // 勞保生育給付：2 個月投保薪資，雙胞胎以上依比例
    leaveRate: [0.6, 0.2],              // 育嬰留停津貼 60%＋薪資補助 20%
    leaveMax: 6,                        // 每位家長每名子女最長 6 個月（同時撫育二人以上以一人為限）
    allowance: [5000, 6000, 7000],      // 未滿 2 歲、2 至未滿 5 歲育兒津貼（第 1／2／3 名以上）
    care: { "public": [7000, 8000, 9000], quasi: [13000, 14000, 15000] },   // 托育補助一般戶
    grades: {                           // 勞保投保薪資分級表（含低於最低工資之部分工時級距）
      2026: [11100, 12540, 13500, 15840, 16500, 17280, 17880, 19047, 20008, 21009, 22000, 23100, 24000, 25250, 26400, 27600, 28590,
             29500, 30300, 31800, 33300, 34800, 36300, 38200, 40100, 42000, 43900, 45800],
      2027: [11100, 12540, 13500, 15840, 16500, 17280, 17880, 19047, 20008, 21009, 22000, 23100, 24000, 25250, 26400, 27600, 28590, 29500,
             30900, 31800, 33300, 34800, 36300, 38200, 40100, 42000, 43900, 45800]
    },
    minWage: { 2026: 29500, 2027: 30900 }
  };
  function table(y) { return y >= 2027 ? 2027 : 2026; }
  // 投保薪資：取「大於或等於薪水」的最低一級，超過最高級用最高級
  function grade(salary, y) {
    var g = P.grades[table(y)], s = Math.max(0, Math.round(Number(salary) || 0));
    for (var i = 0; i < g.length; i++) if (s <= g[i]) return g[i];
    return g[g.length - 1];
  }
  function ym(by, bm, idx) { var t = by * 12 + (bm - 1) + (idx - 1); return { y: Math.floor(t / 12), m: t % 12 + 1 }; }
  function idxOf(by, bm, y, m) { return (y - by) * 12 + (m - bm) + 1; }
  function y5(by, bm, sep1) { return (bm <= 8 || (bm === 9 && sep1)) ? by + 5 : by + 6; }
  function ord(o) { return Math.min(Math.max(o, 1), 3) - 1; }

  /* inp = { birth:{y,m}, sep1:bool, today:{y,m}, order:1-3, multiples:1-3,
   *   mom:{work:"co"|"co_new"|"union"|"none", salary, leave:0-6, start:1-36},
   *   dad:{同上}, care0:"home"|"public"|"quasi", careStart:2-23, care2:"home"|"cheap"|"stay" } */
  function calc(inp) {
    var by = inp.birth.y, bm = inp.birth.m, n = Math.min(Math.max(inp.multiples || 1, 1), 3);
    var order = Math.min(Math.max(inp.order || 1, 1), 3);
    var r = { months: {}, notes: [], A: 0, Agive: 0, Asub: 0, B: { mom: 0, dad: 0 }, Bm: { mom: 0, dad: 0 }, Bw: { mom: 0, dad: 0 },
              Bwhy: { mom: "", dad: "" }, C1: 0, C2: 0, D: 0, y5: y5(by, bm, !!inp.sep1) };
    function add(idx, key, v) { if (!v) return; var o = r.months[idx] || (r.months[idx] = { B: 0, C1: 0, C2: 0, D: 0 }); o[key] += v; }
    // A 生育給付＋補助（出生後一次，算在第 1 個月）
    if (by >= P.birthSubsidyFrom) {
      r.A = P.birthTotal * n;
      var mw = inp.mom && inp.mom.work;
      if (mw === "co" || mw === "co_new" || mw === "union") {
        r.Agive = P.birthMonths * grade(inp.mom.salary, by) * n; r.Asub = r.A - r.Agive;
      }
    } else r.notes.push("born-before-2026");
    // B 育嬰留職停薪津貼
    ["mom", "dad"].forEach(function (k) {
      var p = inp[k] || {}, months = Math.min(Math.max(Math.round(p.leave || 0), 0), P.leaveMax), s = Math.min(Math.max(Math.round(p.start || 1), 1), 36);
      if (!months) return;
      if (p.work !== "co") { r.Bwhy[k] = p.work === "co_new" ? "not-1y" : p.work === "union" ? "union" : "none"; return; }
      if (s + months - 1 > 36) { months = 36 - s + 1; r.Bwhy[k] = "over-3"; }
      var st = ym(by, bm, s), w = grade(p.salary, st.y), per = Math.round(w * P.leaveRate[0]) + Math.round(w * P.leaveRate[1]);
      r.Bw[k] = w; r.Bm[k] = per; r.B[k] = per * months;
      for (var i = 0; i < months; i++) add(s + i, "B", per);
    });
    // C、D 每名孩子
    var cs = Math.min(Math.max(Math.round(inp.careStart || 7), 2), 23), endD = idxOf(by, bm, r.y5, 7);
    var stayType = inp.care0 === "public" ? "public" : "quasi";
    r.endD = endD;
    for (var k = 0; k < n; k++) {
      var o = ord(order + k);
      for (var i = 1; i <= 25; i++) {
        if (inp.care0 !== "home" && i >= cs) { r.C2 += P.care[inp.care0][o]; add(i, "C2", P.care[inp.care0][o]); }
        else { r.C1 += P.allowance[o]; add(i, "C1", P.allowance[o]); }
      }
      var dStart = 26;
      if (inp.care2 === "stay") {
        for (i = 26; i <= 36; i++) { r.C2 += P.care[stayType][o]; add(i, "C2", P.care[stayType][o]); }
        dStart = 37;
      }
      if (inp.care2 !== "cheap") for (i = dStart; i <= endD; i++) { r.D += P.allowance[o]; add(i, "D", P.allowance[o]); }
    }
    r.Btotal = r.B.mom + r.B.dad;
    r.cash = r.A + r.Btotal + r.C1 + r.D; r.credit = r.C2; r.total = r.cash + r.credit;
    // 從這個月起
    var t = inp.today ? idxOf(by, bm, inp.today.y, inp.today.m) : 0;
    r.todayIdx = t; r.fromNow = 0;
    if (t <= 1) r.fromNow += r.A;
    Object.keys(r.months).forEach(function (key) { var x = r.months[key]; if (Number(key) >= t) r.fromNow += x.B + x.C1 + x.C2 + x.D; });
    r.finished = t > Math.max(endD, 36);
    return r;
  }
  var api = { P: P, calc: calc, grade: grade, ym: ym, idxOf: idxOf, y5: y5 };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SumpanBaby = api;
})(this);
