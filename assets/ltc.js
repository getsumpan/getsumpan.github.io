/* 長照補助試算：依《長期照顧服務申請及給付辦法》（114.6.19 修正，附表二、三、五）。純瀏覽器計算。 */
(function (root) {
  "use strict";
  var CARE = { 2: 10020, 3: 15460, 4: 18580, 5: 24100, 6: 28070, 7: 32090, 8: 36180 };   // 照顧及專業服務，每月
  var TRANS = { 1: 1680, 2: 1840, 3: 2000, 4: 2400 };                                       // 交通接送，每月，依區
  var AIDS = { g1: 40000, g2: 60000 };                                                       // 輔具及居家無障礙，每 3 年
  var RESPITE = function (lv) { return lv >= 7 ? 48510 : 32340; };                            // 喘息，每年
  // 部分負擔比率（附表五），單位：千分比避免小數誤差。cls 1=第一類 2=第二類 3=第三類
  var R_CARE = { 1: 0, 2: 50, 3: 160 };
  var R_TRANS = { 1: { 1: 0, 2: 100, 3: 300 }, 2: { 1: 0, 2: 90, 3: 270 }, 3: { 1: 0, 2: 80, 3: 250 }, 4: { 1: 0, 2: 70, 3: 210 } };
  var R_AIDS = { 1: 0, 2: 100, 3: 300 };
  var R_RESP = { 1: 0, 2: 50, 3: 160 };
  var ZONE1 = ["臺北市", "基隆市", "新竹市", "嘉義市"];
  var ZONE2 = ["新北市", "桃園市", "臺中市", "臺南市", "彰化縣", "雲林縣", "新竹縣", "苗栗縣", "嘉義縣", "宜蘭縣"];
  var ZONE3 = ["高雄市", "屏東縣", "南投縣"];
  var ZONE4 = ["花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣"];
  var REMOTE = {   // 附表三：列為第四區的偏遠鄉鎮市區
    "新北市": ["烏來區", "石碇區", "坪林區", "平溪區", "雙溪區", "貢寮區"], "桃園市": ["復興區"],
    "臺南市": ["楠西區", "南化區", "左鎮區", "龍崎區"], "新竹縣": ["五峰鄉", "尖石鄉", "關西鎮", "峨眉鄉"],
    "苗栗縣": ["泰安鄉", "南庄鄉", "獅潭鄉", "三灣鄉"], "臺中市": ["和平區"],
    "南投縣": ["仁愛鄉", "信義鄉", "魚池鄉", "中寮鄉", "國姓鄉", "鹿谷鄉"], "嘉義縣": ["阿里山鄉", "番路鄉", "大埔鄉"],
    "高雄市": ["那瑪夏區", "桃源區", "茂林區", "田寮區", "六龜區", "甲仙區", "杉林區"],
    "屏東縣": ["三地門鄉", "霧臺鄉", "瑪家鄉", "泰武鄉", "來義鄉", "春日鄉", "獅子鄉", "牡丹鄉", "滿州鄉", "琉球鄉"],
    "宜蘭縣": ["大同鄉", "南澳鄉"]
  };
  function zone(county, town) {
    if (ZONE4.indexOf(county) >= 0) return 4;
    if (REMOTE[county] && REMOTE[county].indexOf(town) >= 0) return 4;
    if (ZONE1.indexOf(county) >= 0) return 1;
    if (ZONE2.indexOf(county) >= 0) return 2;
    if (ZONE3.indexOf(county) >= 0) return 3;
    return 0;
  }
  // 自付＝使用金額 × 比率，小數點後無條件捨去（附表五附注）。超過額度的部分全額自費。
  function pay(use, quota, permille) {
    var inQ = Math.min(use, quota), over = Math.max(use - quota, 0);
    var co = Math.floor(inQ * permille / 1000);
    return { quota: quota, use: use, copay: co, over: over, self: co + over, gov: inQ - co };
  }
  /* inp: {level:2-8, cls:1|2|3, county, town, foreign:bool, aidsGroup:"g1"|"g2",
           careUse(null=用滿), transUse(null=用滿), respiteUse(null=用滿), aidsUse(null=用滿)} */
  function calc(inp) {
    var lv = Number(inp.level), cls = Number(inp.cls), z = zone(inp.county, inp.town);
    if (!CARE[lv] || !(cls in R_CARE) || !z) return null;
    var careQ = inp.foreign ? Math.round(CARE[lv] * 0.3) : CARE[lv];
    function u(v, q) { return v === null || v === undefined || v === "" ? q : Math.max(0, Math.floor(Number(v) || 0)); }
    var care = pay(u(inp.careUse, careQ), careQ, R_CARE[cls]);
    var trans = pay(u(inp.transUse, TRANS[z]), TRANS[z], R_TRANS[z][cls]);
    var resp = pay(u(inp.respiteUse, RESPITE(lv)), RESPITE(lv), R_RESP[cls]);
    var aq = AIDS[inp.aidsGroup === "g2" ? "g2" : "g1"];
    var aids = pay(u(inp.aidsUse, aq), aq, R_AIDS[cls]);
    var yearGov = (care.gov + trans.gov) * 12 + resp.gov, yearSelf = (care.self + trans.self) * 12 + resp.self;
    return { zone: z, care: care, trans: trans, respite: resp, aids: aids, careFull: CARE[lv],
             rates: { care: R_CARE[cls] / 10, trans: R_TRANS[z][cls] / 10, aids: R_AIDS[cls] / 10, respite: R_RESP[cls] / 10 },
             monthSelf: care.self + trans.self, monthGov: care.gov + trans.gov, yearGov: yearGov, yearSelf: yearSelf };
  }
  var API = { calc: calc, zone: zone, REMOTE: REMOTE, COUNTIES: ZONE1.concat(ZONE2, ZONE3, ZONE4), CARE: CARE, TRANS: TRANS };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SumpanLTC = API;
})(this);
