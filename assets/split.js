/* 分帳結算：貼上文字自動拆帳、多幣別換算、依人數或比例分攤，n 個人最多轉 n−1 次。
   全部在瀏覽器計算，不連任何伺服器。Node 也能 require（測試用）。
   解析原則：看不確定的行寧可不加、告訴使用者原因，也不要默默猜錯。 */
(function (root) {
  "use strict";
  var CUR = [
    ["JPY", /日幣|日圓|日元|円|JPY|¥|￥/i], ["KRW", /韓元|韓幣|韓圜|KRW|₩/i], ["USD", /美金|美元|USD|US\$/i],
    ["EUR", /歐元|EUR|€/i], ["HKD", /港幣|港元|HKD/i], ["CNY", /人民幣|RMB|CNY/i], ["THB", /泰銖|THB/i],
    ["VND", /越南盾|越盾|VND/i], ["SGD", /新加坡幣|新幣|SGD/i], ["MYR", /令吉|馬幣|MYR/i], ["GBP", /英鎊|GBP|£/i],
    ["AUD", /澳幣|澳元|AUD/i], ["TWD", /新台幣|新臺幣|台幣|臺幣|TWD|NTD|NT\$/i]
  ];
  var CUR_NAME = { TWD: "台幣", JPY: "日幣", KRW: "韓元", USD: "美金", EUR: "歐元", HKD: "港幣", CNY: "人民幣", THB: "泰銖",
                   VND: "越南盾", SGD: "新幣", MYR: "馬幣", GBP: "英鎊", AUD: "澳幣" };
  // 不認得的幣別：寧可略過，也不要當成台幣
  var CUR_UNKNOWN = /幣|披索|瑞郎|盧比|里拉|盾|加元|紐元|\b(yen|won|peso|baht|rupees?|dollars?|euros?|CAD|CHF|NZD|PHP|INR|IDR)\b/i;
  var MONEY_MARK = /^\s*(元|塊|圓)/;
  var PAY = "(?:先付了|先付|付了|付款|付|先墊了|先墊|墊了|墊付|墊|出了|出錢|買單|結帳|刷卡|刷了|刷)";
  var SKIP = /轉.{0,8}給|轉帳|還|借|已轉|請客|請大家|我請|收到|欠|付我|給我|匯給|匯款|給\s*[^\s\d]{1,8}\s*\$?\d/;
  var ALL = /大家|全部人|所有人|全員|每個人|我們|平分/;
  var EXCL_POST = /沒吃|沒喝|沒去|沒搭|沒坐|沒參加|不吃|不喝|不用分|不分|除外|不算|以外/;
  var EXCL_PRE = /不含|除了|扣掉|扣除|不算|沒有|不包括|不包含/;
  var PER_HEAD = /每人|一人|每個人|每位|各\s*\d|各付/;
  var TIMEW = /^(是|由|今天|剛剛|剛才|昨天|昨晚|晚上|中午|早上|然後|另外|還有|先)+/;
  // 數量單位：只有不大於 99 的數字接這些字才當數量（「3200 晚餐」是金額，「2 晚」是數量）
  var QTY_UNIT = /^\s*(個人|人份|人|位|杯|張|份|晚|天|夜|期|小時|個|次|碗|瓶|件|台(?!幣)|間|歲|號|樓|折|成|趟|包|盒|罐|顆|公斤|kg|km|公里|分鐘|點|度|樣|道|串|片|本|套)/i;
  var CN_NUM = { "一": 1, "兩": 2, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10 };

  function fullToHalf(s) {
    return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[Ａ-Ｚａ-ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/，/g, ",").replace(/．/g, ".").replace(/（/g, "(").replace(/）/g, ")").replace(/：/g, ":").replace(/　/g, " ")
      .replace(/＄/g, "$").replace(/[×＊]/g, "x").replace(/＋/g, "+");
  }
  var DATE_RE = /\d{1,4}\s*[\/年]\s*\d{1,2}(\s*[\/月]\s*\d{1,2}\s*日?)?|\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{1,2}:\d{2}(:\d{2})?/g;
  var PHONE_RE = /\d{2,4}-\d{2,4}(-\d{2,6})*|\d{8,}/g;
  // 「1萬2千」「1萬2」「2百」「1.5萬」「3千5」→ 數值
  function cjk(tok) {
    var re = /(\d+(?:\.\d+)?)\s*(萬|千|百)?/g, m, total = 0, prev = null, NEXT = { "萬": 1000, "千": 100, "百": 10 }, MUL = { "萬": 10000, "千": 1000, "百": 100 };
    while ((m = re.exec(tok))) {
      var v = Number(m[1]);
      if (m[2]) { total += v * MUL[m[2]]; prev = m[2]; } else { total += prev ? v * NEXT[prev] : v; prev = null; }
    }
    return total;
  }
  /* 找出行內所有金額候選 [{v, neg}]。括號、日期、時間、電話、帳號、百分比、「匯率 32」「分 3 期」先排除。 */
  function amounts(s) {
    var blank = function (x) { return "\u0002".repeat(x.length); };
    s = s.replace(/\([^)]*\)/g, blank).replace(DATE_RE, blank).replace(PHONE_RE, blank)
         .replace(/(匯率|分)\s*\d+(\.\d+)?/g, blank).replace(/\d+(\.\d+)?\s*(%|％|趴)/g, blank);
    var re = /(\d[\d,]*(?:\.\d+)?)((?:\s*(?:萬|千|百)\s*\d*)*)(\s*[kK](?![a-zA-Z]))?/g, m, out = [];
    while ((m = re.exec(s))) {
      var raw = m[0], start = m.index, end = start + raw.length, after = s.slice(end), before = s.slice(0, start);
      if (/(^|[^\d\s])\s*-\s*$/.test(before) || /^\s*-\s*$/.test(before)) { out.push({ neg: true }); continue; }
      if (/\d[^\s\d]{0,4}\s*x\s*$/i.test(before)) continue;                       // 「600x2」的 2 由 600 處理
      var v = m[3] ? Number(m[1].replace(/,/g, "")) * 1000 : /[萬千百]/.test(raw) ? cjk(raw) : Number(m[1].replace(/,/g, ""));
      if (!m[2] && !m[3] && v <= 99 && QTY_UNIT.test(after)) continue;          // 數量，不是金額
      var mul = after.match(/^\s*([^\s\d]{0,4}?)\s*x\s*(\d{1,2})(?!\d)/i);         // 「600x2」「500日幣x3」
      if (mul) { v = v * Number(mul[2]); re.lastIndex = end + mul[0].length; }
      if (!(v > 0) || !isFinite(v)) continue;
      out.push({ v: Math.round(v * 100) / 100 });
    }
    return out;
  }
  function findAmount(s) { var c = amounts(s); return c.length === 1 && !c[0].neg ? c[0].v : 0; }
  function findCurrency(s, base) {
    for (var i = 0; i < CUR.length; i++) if (CUR[i][1].test(s)) return CUR[i][0];
    var rest = s; CUR.forEach(function (c) { rest = rest.replace(new RegExp(c[1].source, "gi"), " "); });
    return CUR_UNKNOWN.test(rest) ? null : base;
  }
  /* 在一段文字裡找出所有已知成員名字（長的先比對），依出現順序。 */
  function namesIn(s, members) {
    var found = [], sorted = members.slice().sort(function (a, b) { return b.length - a.length; }), rest = s;
    sorted.forEach(function (n) {
      if (!n) return;
      var i = rest.indexOf(n);
      if (i >= 0) { found.push({ n: n, i: i }); rest = rest.split(n).join("\u0000".repeat(n.length)); }
    });
    found.sort(function (a, b) { return a.i - b.i; });
    return found.map(function (x) { return x.n; });
  }
  function fail(reason) { return { ok: false, reason: reason }; }
  function headCount(s) {
    var m = s.match(/(\d{1,2}|[一兩二三四五六七八九十])\s*個?人\s*(?:平|一起|均)?分/);
    return m ? (CN_NUM[m[1]] || Number(m[1])) : 0;
  }

  /* 把一行文字拆成一筆帳。members：目前成員；me：「我」是誰；base：主幣別。
     回傳 {ok, payer, amount, currency, desc, among(null=全部), newNames, reason} */
  function parseLine(raw, members, me, base) {
    var line = fullToHalf(raw).trim(), speaker = "";
    if (!line) return fail("空白");
    // LINE 匯出格式：「20:12\t小明\t訊息」「20:12 小明 訊息」；或「小明: 訊息」
    var tab = line.split("\t"), sp;
    if (tab.length >= 3 && /^(上午|下午)?\s*\d{1,2}:\d{2}/.test(tab[0])) { speaker = tab[1].trim(); line = tab.slice(2).join(" "); }
    else if ((sp = line.match(/^(?:上午|下午)?\s*\d{1,2}:\d{2}\s+(\S{1,12})\s+(.+)$/))) { speaker = sp[1]; line = sp[2]; }
    else {
      var colon = line.match(/^([^\s:\d]{1,12})\s*:\s*(.+)$/);
      if (colon && !/^(備註|說明|註|PS|總計|合計|小計|金額|日期|時間)$/i.test(colon[1])) { speaker = colon[1]; line = colon[2]; }
      else if (colon) return fail("看不出是誰付的，請寫成「小明付 晚餐 3200」");
    }
    speaker = speaker.replace(/^@/, "");
    line = line.replace(/@\S+/g, " ").trim();
    if (SKIP.test(line)) return fail("看起來是還款、借錢、欠款或請客，略過");
    if (PER_HEAD.test(line)) return fail("寫的是每人金額，請改寫總額（例如「KTV 1500 五人分」）");
    var cands = amounts(line);
    if (!cands.length) return fail("找不到金額");
    if (cands.some(function (x) { return x.neg; })) return fail("有負數，看不懂是退款還是什麼，請手動新增");
    if (cands.length > 1) return fail("一行有好幾個金額，請一行只寫一筆（例如把晚餐和小費分兩行）");
    var amount = cands[0].v, currency = findCurrency(line, base);
    if (!currency) return fail("不認得的幣別，請改成台幣、日幣、韓元、美金等，或手動新增");
    var known = members.slice(), newNames = [], payer = "";
    var noParen = line.replace(/\([^)]*\)/g, " ");
    var hasVerb = new RegExp(PAY).test(noParen);
    var hasMark = /\d\s*(萬|千|百)?\s*(元|塊|圓)/.test(noParen) || /\$\s*\d|NT\$|US\$|¥|₩|€|£/.test(noParen) || currency !== base || CUR[CUR.length - 1][1].test(noParen);
    // 「誰付」：「X付／X刷卡／X墊」
    var pm = noParen.match(new RegExp("([^\\s\\d,.:()、/$]{1,12}?)\\s*" + PAY));
    if (pm) {
      var cand = pm[1].replace(TIMEW, ""), helper = cand.match(/^(.*?)(幫|替|代)/);
      if (helper) cand = helper[1];
      var hit = namesIn(cand, known);
      if (hit.length > 1 || /[跟和與及、+]/.test(cand) && (hit.length || /我/.test(cand))) return fail("好像是兩個人一起付的，請拆成兩行，各寫各付多少");
      if (/^我們?$/.test(cand) || /我$/.test(cand) && !hit.length) payer = speaker || me || "我";
      else if (hit.length) payer = hit[0];
      else if (cand && pm.index === 0 && cand.length <= 6) payer = cand;   // 只有「行首名字＋付」才新增成員
    }
    if (!payer) {
      // 「晚餐 3200 小明」：行內只出現一個成員名字（不在括號或分攤片語裡）就當付款人
      var outside = noParen.replace(/[^\s\d]{1,40}?(平?分|一起分|均分)(?!\d)/g, " ");
      var hits = namesIn(outside, known);
      if (hits.length === 1 && (hasVerb || hasMark || /^\s*\S+\s+[\d,.]+\s*\S*\s+\S+\s*$/.test(outside))) payer = hits[0];
      else if (hits.length > 1) return fail("出現好幾個名字，看不出是誰付的，請寫成「小明付 …」");
      else if (speaker && (hasVerb || hasMark)) payer = speaker;
      else if (/(^|[^們])我/.test(outside) && hasVerb) payer = me || "我";
    }
    if (!payer) return fail(speaker ? "看起來不像付款訊息；是付款的話請寫「付」或「元」，例如「我付了晚餐 3200」" : "看不出是誰付的，請在行首寫名字，例如「小明付」");
    if (payer === "我") payer = me || speaker;
    if (!payer) return fail("看不出「我」是誰，請先在上面選「對話裡的我是誰」");
    if (known.indexOf(payer) < 0) { known.push(payer); newNames.push(payer); }
    // 「誰要分」
    function who(s) {
      var n = namesIn(s.replace(/我們/g, " ").replace(/我/g, "\u0001"), known);
      if (/(^|[^們])我(?!們)/.test(s) && (speaker || me)) n.push(speaker || me);
      return n.filter(function (x, i, a) { return a.indexOf(x) === i; });
    }
    var among = null, br = line.match(/\(([^)]*)\)/), segM = noParen.match(/([^\s\d]{1,40}?)(?:平?分|一起分|均分)(?!\d)/);
    var exPre = noParen.match(new RegExp("(" + EXCL_PRE.source + ")\\s*([^\\s\\d,]{1,20})")), exPost = noParen.match(new RegExp("([^\\s\\d,]{1,20}?)\\s*(" + EXCL_POST.source + ")"));
    var brEx = br && (EXCL_PRE.test(br[1]) || EXCL_POST.test(br[1]));
    if (exPre || exPost || brEx) {
      var exText = brEx ? br[1] : exPre ? exPre[2] : exPost[1], ex = who(exText);
      if (!ex.length) {
        if (brEx && !/[^\s含不小費服務稅]/.test(br[1].replace(/不含|含/g, ""))) ex = [];       // 「(不含小費)」這類說明
        else return fail("有「不含、沒吃」之類的字，但看不出是誰，請手動調整這筆的分攤對象");
      }
      if (ex.length) {
        among = known.filter(function (n) { return ex.indexOf(n) < 0; });
        if (!among.length) return fail("排除之後沒有人要分，請手動調整");
      }
    } else if (br) {
      var toks = br[1].split(/[、,\/\s和跟與及+]+/).filter(Boolean), l = who(br[1]);
      if (l.length) {
        var unknown = toks.filter(function (t) { return t !== "我" && !/^我們/.test(t) && known.indexOf(t) < 0 && !namesIn(t, known).length; });
        if (unknown.length) return fail("括號裡的「" + unknown.join("、") + "」不是成員，請先在上面加入，或改寫");
        among = l;
      }
    } else if (segM && !ALL.test(segM[1])) {
      var l2 = who(segM[1]); if (l2.length) among = l2;
    }
    var hc = headCount(noParen);
    if (hc && hc !== (among ? among.length : known.length)) return fail("寫「" + hc + " 人分」，但對應到 " + (among ? among.length : known.length) + " 位成員，請確認名單或手動調整");
    // 說明：去掉付款片語、金額、幣別、括號、日期
    var desc = noParen;
    if (pm) desc = desc.replace(pm[0], " ");
    desc = desc.replace(/分\s*\d+\s*期/g, " ").replace(DATE_RE, " ").replace(PHONE_RE, " ")
      .replace(/\d[\d,]*(\.\d+)?(\s*(萬|千|百)\s*\d*)*(\s*[kK](?![a-zA-Z]))?(\s*[^\s\d]{0,4}?\s*x\s*\d{1,2})?/gi, " ");
    CUR.forEach(function (c) { desc = desc.replace(new RegExp(c[1].source, "gi"), " "); });
    if (segM) desc = desc.replace(segM[0], " ");
    if (exPre) desc = desc.replace(exPre[0], " ");
    if (exPost) desc = desc.replace(exPost[0], " ");
    desc = desc.split(payer).join(" ").replace(/[元塊$]|大家|全部人|所有人|每個人|一起/g, " ").replace(/^\s*(我|了|的)\s*/, "")
      .replace(/[\s:,。.!！~～]+/g, " ").trim();
    if (!desc) desc = "支出";
    if (desc.length > 30) desc = desc.slice(0, 30);
    return { ok: true, payer: payer, amount: amount, currency: currency, desc: desc, among: among, newNames: newNames };
  }

  function parseText(text, members, me, base) {
    var mem = members.slice(), out = [], skipped = [], added = [];
    String(text).split(/\r?\n/).forEach(function (raw, i) {
      if (!raw.trim()) return;
      var r = parseLine(raw, mem, me, base);
      if (r.ok) { r.newNames.forEach(function (n) { if (mem.indexOf(n) < 0) { mem.push(n); added.push(n); } }); out.push(r); }
      else skipped.push({ line: i + 1, text: raw.trim().slice(0, 40), reason: r.reason });
    });
    return { items: out, members: mem, skipped: skipped, added: added };
  }

  /* ---- 結算（以「分」為單位的整數運算，避免小數誤差） ---- */
  // 把 total（分）依權重分給 names，最大餘數法；同餘數依名單順序。
  function allocate(total, names, weights) {
    // 權重取到小數 3 位並換成整數，全程整數運算，餘數比較才不會受浮點誤差影響。
    var w = names.map(function (n) { var has = weights && Object.prototype.hasOwnProperty.call(weights, n), x = !has || weights[n] === null || weights[n] === "" ? 1 : Number(weights[n]); return isFinite(x) && x > 0 ? Math.round(x * 1000) : 0; });
    var sw = w.reduce(function (a, b) { return a + b; }, 0);
    if (sw <= 0) { w = names.map(function () { return 1; }); sw = names.length; }
    var base = [], rem = [], used = 0;
    names.forEach(function (n, i) {
      var p = total * w[i], f = Math.floor(p / sw);
      base.push(f); used += f; rem.push({ i: i, r: p - f * sw });
    });
    rem.sort(function (a, b) { return (b.r - a.r) || (a.i - b.i); });
    for (var k = 0; k < total - used; k++) base[rem[k % rem.length].i] += 1;
    var o = Object.create(null); names.forEach(function (n, i) { o[n] = base[i]; }); return o;
  }

  /* inp: {members:[..], base:"TWD", rates:{JPY:0.21}, mode:"equal"|"weight", weights:{name:n},
          items:[{payer, amount, currency, among:null|[..]}]}
     回傳 {ok, error, totalBase, paid:{}, owed:{}, net:{}, transfers:[{from,to,amount}], rows:[{base}]}（金額單位：元，兩位小數） */
  function settle(inp) {
    var members = inp.members.filter(function (m, i, a) { return m && a.indexOf(m) === i; });
    var paid = Object.create(null), owed = Object.create(null), rows = [], missing = [];
    members.forEach(function (m) { paid[m] = 0; owed[m] = 0; });
    (inp.items || []).forEach(function (it, idx) {
      var rate = it.currency === inp.base ? 1 : Number(inp.rates && inp.rates[it.currency]);
      if (!(rate > 0)) { if (missing.indexOf(it.currency) < 0) missing.push(it.currency); rows.push({ base: null }); return; }
      var cents = Math.round(Number((Number(it.amount) * rate * 100).toPrecision(12)));   // 四捨五入到分；先去掉浮點誤差
      if (!(cents > 0) || members.indexOf(it.payer) < 0) { rows.push({ base: null }); return; }
      var among = (it.among && it.among.length ? it.among : members).filter(function (n) { return members.indexOf(n) >= 0; });
      if (!among.length) among = members;
      var share = allocate(cents, among, inp.mode === "weight" ? inp.weights : null);
      paid[it.payer] += cents;
      among.forEach(function (n) { owed[n] += share[n]; });
      rows.push({ base: cents / 100, share: share });
    });
    var net = Object.create(null), total = 0;
    members.forEach(function (m) { net[m] = paid[m] - owed[m]; total += paid[m]; });
    var transfers = minTransfers(members, net);
    function toYuan(o) { var r = Object.create(null); for (var k in o) r[k] = o[k] / 100; return r; }
    rows.forEach(function (r) { if (r.share) r.share = toYuan(r.share); });
    return { ok: !missing.length, missing: missing, totalBase: total / 100, paid: toYuan(paid), owed: toYuan(owed), net: toYuan(net),
             transfers: transfers.map(function (t) { return { from: t.from, to: t.to, amount: t.amount / 100 }; }), rows: rows };
  }
  // 貪婪法：每次讓欠最多的人轉給應收最多的人，最多 n-1 筆。同額依名單順序，結果固定。
  function minTransfers(members, net) {
    var d = [], c = [], out = [];
    members.forEach(function (m, i) { if (net[m] < 0) d.push({ m: m, v: -net[m], i: i }); else if (net[m] > 0) c.push({ m: m, v: net[m], i: i }); });
    function pick(a) { var b = 0; for (var k = 1; k < a.length; k++) if (a[k].v > a[b].v || (a[k].v === a[b].v && a[k].i < a[b].i)) b = k; return b; }
    while (d.length && c.length) {
      var x = pick(d), y = pick(c), amt = Math.min(d[x].v, c[y].v);
      out.push({ from: d[x].m, to: c[y].m, amount: amt });
      d[x].v -= amt; c[y].v -= amt;
      if (!d[x].v) d.splice(x, 1);
      if (!c[y].v) c.splice(y, 1);
    }
    return out;
  }
  // 顯示用：轉帳金額四捨五入到元（台幣不收角）；回傳元。
  function roundYuan(v) { return Math.round(v); }

  var API = { parseLine: parseLine, parseText: parseText, settle: settle, allocate: allocate, findAmount: findAmount,
              CUR_NAME: CUR_NAME, roundYuan: roundYuan };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SumpanSplit = API;
})(this);
