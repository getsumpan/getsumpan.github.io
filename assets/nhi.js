/* Sumpan 算盤：二代健保補充保費一次算（保險對象個人部分，六類所得）
 * 規則來源：健保署「115年投保單位(雇主)及保險對象補充保險費資料簡表」、「二代健保補充保險費簡介」(115.01.05 版)。
 * 費率 2.11%（110/1/1 起）。單次給付上限 1,000 萬。兼職薪資下限：達當年最低工資（2026 年 29,500；2027 年 30,900，勞動部 2026-10-16 公告）。
 * 執行業務、股利、利息、租金下限：單次達 20,000。獎金：全年累計超過當月投保金額 4 倍的部分。
 * 金額一律整數元，保費四捨五入到元。 */
(function (root) {
  "use strict";
  var RATE_NUM = 211, RATE_DEN = 10000;           // 2.11%
  var CAP = 10000000, THRESH = 20000;
  var MIN_WAGE = { 2026: 29500, 2027: 30900 };
  var TYPES = ["bonus", "parttime", "pro", "dividend", "interest", "rent"];
  var NAMES = { bonus: "獎金", parttime: "兼職薪資", pro: "執行業務收入", dividend: "股利", interest: "利息", rent: "租金" };

  function rHalfUp(num, den) { return Math.floor((num * 2 + den) / (den * 2)); }
  function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.round(v) : 0; }
  function prem(base) { return rHalfUp(base * RATE_NUM, RATE_DEN); }

  /* inp: { year, status, midlow, insured, priorBonus, items:[{type, amount, payerOrg}] }
   * status（在哪裡投保）：employee（在公司、機關、學校投保的受僱者）| dependent（依附家人當眷屬）| union（職業工會，第 2 類）
   *   | farm（農漁會，第 3 類）| pro（專技人員以執行業務所得自行投保）| district（區公所，第 6 類）| low（第 5 類低收入戶）| none（沒有投保資格）
   * midlow：中低收入戶、中低收入老人、領身心障礙生活補助等特定身分（四類所得門檻改為最低工資） */
  function calc(inp) {
    var year = String(inp.year) === "2027" ? 2027 : 2026, mw = MIN_WAGE[year];
    var st = inp.status || "employee", midlow = !!inp.midlow, insured = n(inp.insured), four = insured * 4;
    var cum = n(inp.priorBonus), total = 0, rows = [];
    (inp.items || []).forEach(function (it) {
      var type = TYPES.indexOf(it.type) >= 0 ? it.type : "dividend", amt = n(it.amount);
      var base = 0, why = "", eff = type;
      if (type === "bonus" && st !== "employee") eff = "parttime";    // 不是以受僱者身分在發獎金的單位投保，獎金屬兼職薪資
      if (st === "low" || st === "none") {
        why = st === "low" ? "第 5 類低收入戶，六類所得都免扣" : "沒有投保資格，免扣";
      } else if (eff === "bonus") {
        if (!insured) { why = "請先填健保投保金額"; }
        else {
          var before = Math.max(0, cum - four); cum += amt;
          var over = Math.max(0, cum - four) - before;
          base = Math.min(over, CAP);
          why = over > 0 ? "今年獎金累計 " + cum + " 元，超過投保金額 4 倍（" + four + " 元）的部分是 " + over + " 元" + (over > CAP ? "，單次以 1,000 萬計" : "")
                         : "今年獎金累計 " + cum + " 元，還沒超過投保金額 4 倍（" + four + " 元）";
        }
      } else if (eff === "parttime") {
        if (st === "union") why = "以職業工會（第 2 類）投保，薪資所得免扣";
        else if (amt >= mw) { base = Math.min(amt, CAP); why = "單次達最低工資 " + mw + " 元，全額計算"; }
        else why = "單次未達最低工資 " + mw + " 元，不扣";
        if (type === "bonus") why = "你不是在發獎金的單位投保，這筆算兼職薪資；" + why;
      } else {
        var th = midlow ? mw : THRESH;
        if (eff === "pro" && (st === "pro" || st === "union")) why = st === "pro" ? "以執行業務所得投保，執行業務收入免扣" : "在職業工會以執行業務所得投保，執行業務收入免扣";
        else if (eff === "rent" && !it.payerOrg) why = "租客是個人，不是扣費義務人，不扣";
        else if (amt >= th) { base = Math.min(amt, CAP); why = "單次達 " + th + " 元" + (amt > CAP ? "，超過 1,000 萬的部分不計" : "，全額計算"); }
        else why = "單次未達 " + th + " 元，不扣" + (midlow ? "（特定身分門檻為最低工資）" : "");
      }
      var p = prem(base); total += p;
      rows.push({ type: type, name: NAMES[type], amount: amt, base: base, premium: p, why: why });
    });
    return { year: year, minWage: mw, rows: rows, total: total, bonusCum: cum };
  }
  var api = { calc: calc, MIN_WAGE: MIN_WAGE, NAMES: NAMES, TYPES: TYPES, CAP: CAP, THRESH: THRESH };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SumpanNHI = api;
})(this);
