/* 分帳結算：貼上文字自動拆帳、多幣別換算、依人數或比例分攤，n 個人最多轉 n−1 次。
   全部在瀏覽器計算，不連任何伺服器。Node 也能 require（測試用）。
   解析原則：看不確定的行寧可不加、告訴使用者原因，也不要默默猜錯。 */
(function (root) {
  "use strict";
  var CUR = [
    ["JPY", /日幣|日圓|日元|円|JPY|¥|￥/i], ["KRW", /韓元|韓幣|韓圜|KRW|₩/i], ["USD", /美金|美元|USD|US\$/i],
    ["EUR", /歐元|EUR|€/i], ["HKD", /港幣|港元|HKD/i], ["CNY", /人民幣|RMB|CNY/i], ["THB", /泰銖|THB/i],
    ["VND", /越南盾|越盾|VND/i], ["SGD", /新幣|新加坡幣|SGD/i], ["MYR", /令吉|馬幣|MYR/i], ["GBP", /英鎊|GBP|£/i],
    ["AUD", /澳幣|澳元|AUD/i], ["TWD", /台幣|臺幣|新台幣|新臺幣|TWD|NTD|NT\$/i]
  ];
  var CUR_NAME = { TWD: "台幣", JPY: "日幣", KRW: "韓元", USD: "美金", EUR: "歐元", HKD: "港幣", CNY: "人民幣", THB: "泰銖",
                   VND: "越南盾", SGD: "新幣", MYR: "馬幣", GBP: "英鎊", AUD: "澳幣" };
  var CUR_WORD = /^\s*(元|塊|圓|日幣|日圓|日元|円|韓元|韓幣|韓圜|美金|美元|歐元|港幣|港元|人民幣|泰銖|越南盾|越盾|新幣|令吉|馬幣|英鎊|澳幣|澳元|台幣|臺幣|JPY|KRW|USD|EUR|HKD|CNY|RMB|THB|VND|SGD|MYR|GBP|AUD|TWD|NTD)/i;
  var CUR_PRE = /(NT\$|US\$|\$|¥|￥|₩|€|£)\s*$/;
  var PAY = "(?:先付了|先付|付了|付款|付|先墊了|先墊|墊了|墊付|墊|出了|出錢|買單|結帳|刷卡|刷了|刷)";
  var SKIP = /轉.{0,8}給|轉帳|還給|還你|還妳|還我|已轉|還了|已還|請客|請大家|我請|收到|欠|付我|給我|匯給|匯款/;
  var ALL = /大家|全部人|所有人|全員|每個人|平分/;
  var EXCL = /沒吃|沒喝|沒去|沒有|不含|不用分|不分|除外|不算|以外/;
  var TIMEW = /^(是|由|今天|剛剛|剛才|昨天|昨晚|晚上|中午|早上|然後|另外|還有|先)+/;
  var UNIT_AFTER = /^\s*(個人|人份|人|位|杯|張|份|晚|天|夜|期|小時|個|次|碗|瓶|件|台(?!幣)|間|歲|號|樓|折|成|%|％|趟|包|盒|罐|顆|公斤|kg|km|公里|分鐘|度|M\b)/i;

  function fullToHalf(s) {
    return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/，/g, ",").replace(/．/g, ".").replace(/（/g, "(").replace(/）/g, ")").replace(/：/g, ":").replace(/　/g, " ")
      .replace(/＄/g, "$").replace(/[×＊]/g, "x");
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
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
  /* 找出行內所有金額候選。回傳 [{v, start, end, strong}]；strong＝緊鄰元／幣別／$ 符號。 */
  function amounts(s) {
    var blank = function (x) { return "\u0002".repeat(x.length); };
    s = s.replace(/\([^)]*\)/g, blank).replace(DATE_RE, blank).replace(PHONE_RE, blank).replace(/(匯率|分)\s*\d+(\.\d+)?/g, blank);
    var re = /(\d[\d,]*(?:\.\d+)?)((?:\s*(?:萬|千|百)\s*\d*)*)/g, m, out = [];
    while ((m = re.exec(s))) {
      var raw = m[0], start = m.index, end = start + raw.length, after = s.slice(end), before = s.slice(0, start);
      if (/-\s*$/.test(before) && !/\d\s*-\s*$/.test(before)) { out.push({ neg: true, start: start, end: end }); continue; }
      if (/x\s*$/i.test(before)) continue;                         // 「600x2」的 2 由前一個數字處理
      if (UNIT_AFTER.test(after) && !/^\s*(萬|千|百)/.test(after)) continue;
      var v = /[萬千百]/.test(raw) ? cjk(raw) : Number(m[1].replace(/,/g, ""));
      var mul = after.match(/^\s*(?:[^\s\d]{0,4}?)\s*x\s*(\d+)/i);   // 「600x2」「500日幣x3」
      if (mul) { v = v * Number(mul[1]); end += mul[0].length; }
      if (!(v > 0) || !isFinite(v)) continue;
      out.push({ v: Math.round(v * 100) / 100, start: start, end: end, strong: CUR_WORD.test(s.slice(start + raw.length)) || CUR_PRE.test(before) });
    }
    return out;
  }
  function findAmount(s) {
    var c = amounts(s).filter(function (x) { return !x.neg; }), st = c.filter(function (x) { return x.strong; });
    if (st.length === 1) return st[0].v;
    return c.length === 1 ? c[0].v : 0;
  }
  function findCurrency(s, base) {
    for (var i = 0; i < CUR.length; i++) if (CUR[i][1].test(s)) return CUR[i][0];
    return base;
  }
  /* 在一段文字裡找出所有已知成員名字（長的先比對）。 */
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

  /* 把一行文字拆成一筆帳。members：目前成員；me：「我」是誰；base：主幣別。
     回傳 {ok, payer, amount, currency, desc, among(null=全部), newNames, reason} */
  function parseLine(raw, members, me, base) {
    var line = fullToHalf(raw).trim(), speaker = "";
    if (!line) return fail("空白");
    // LINE 匯出格式：「20:12\t小明\t我付了晚餐 3200」；或「小明: 我付了晚餐 3200」
    var tab = line.split("\t");
    if (tab.length >= 3 && /^(上午|下午)?\s*\d{1,2}:\d{2}/.test(tab[0])) { speaker = tab[1].trim(); line = tab.slice(2).join(" "); }
    else {
      var colon = line.match(/^([^\s:\d]{1,12})\s*:\s*(.+)$/);
      if (colon && !/^(備註|說明|註|PS|總計|合計|小計|金額|日期|時間)$/i.test(colon[1])) { speaker = colon[1]; line = colon[2]; }
      else if (colon) return fail("看不出是誰付的，請寫成「小明付 晚餐 3200」");
    }
    line = line.replace(/@\S+/g, " ").trim();
    if (SKIP.test(line)) return fail("看起來是還款、欠款或請客，略過");
    var cands = amounts(line);
    if (cands.some(function (x) { return x.neg; })) return fail("有負數，看不懂是退款還是什麼，請手動新增");
    var strong = cands.filter(function (x) { return x.strong; }), pick = strong.length === 1 ? strong[0] : cands.length === 1 ? cands[0] : null;
    if (!cands.length) return fail("找不到金額");
    if (!pick) return fail("一行有好幾個金額，請一行只寫一筆（例如把油錢和過路費分兩行）");
    var amount = pick.v, currency = findCurrency(line, base);
    var known = members.slice(), newNames = [], payer = "";
    var noParen = line.replace(/\([^)]*\)/g, " ");
    // 「誰付」：行首（或時間詞後）的「X付／X刷卡／X墊」
    var pm = noParen.match(new RegExp("^\\s*([^\\s\\d,.:()、/$]{1,8}?)\\s*" + PAY)) || noParen.match(new RegExp("([^\\s\\d,.:()、/$]{1,8}?)\\s*" + PAY));
    var atStart = pm && pm.index === 0;
    if (pm) {
      var cand = pm[1].replace(TIMEW, "");
      var hit = namesIn(cand, known);
      if (/[跟和與及、]/.test(cand) && (hit.length > 1 || /我/.test(cand))) return fail("好像是兩個人一起付的，請拆成兩行，各寫各付多少");
      if (/^我們?$/.test(cand)) payer = speaker || me || "我";
      else if (hit.length) payer = hit[hit.length - 1];
      else if (/我$/.test(cand)) payer = speaker || me || "我";
      else if (cand && atStart && cand.length <= 6) payer = cand;      // 只有「行首名字＋付」才新增成員
    }
    if (!payer) {
      // 「晚餐 3200 小明」：行內出現一個成員名字（不在括號裡、不在分攤片語裡）就當付款人
      var outside = noParen.replace(/[^\s\d]{1,40}?(平?分|一起分|均分)(?!\d)/g, " ");
      var hits = namesIn(outside, known);
      if (hits.length === 1) payer = hits[0];
      else if (hits.length > 1) return fail("出現好幾個名字，看不出是誰付的，請寫成「小明付 …」");
      else if (speaker) payer = speaker;
      else if (/(^|[^們])我/.test(outside)) payer = me || "我";
    }
    if (!payer) return fail("看不出是誰付的，請在行首寫名字，例如「小明付」");
    if (payer === "我") payer = me || speaker;
    if (!payer) return fail("看不出「我」是誰，請先在上面選「對話裡的我是誰」");
    if (known.indexOf(payer) < 0) { known.push(payer); newNames.push(payer); }
    // 「誰要分」：括號或「A、B分」裡的已知名字；有「沒吃／不含／不用分」就是排除名單
    var among = null, br = line.match(/\(([^)]*)\)/), segM = noParen.match(/([^\s\d]{1,40}?)(?:平?分|一起分|均分)(?!\d)/);
    var exclText = (br && EXCL.test(br[1])) ? br[1] : (noParen.match(new RegExp("([^\\s\\d]{1,20}?)(" + EXCL.source + ")")) || [])[0];
    function who(s) {
      var n = namesIn(s.replace(/(^|[^們])我/g, function (m0, p) { return p + "\u0001"; }), known);
      if (/(^|[^們])我/.test(s) && (speaker || me)) n.push(speaker || me);
      return n.filter(function (x, i, a) { return a.indexOf(x) === i; });
    }
    if (exclText) {
      var ex = who(exclText);
      if (!ex.length) return fail("有「不含、沒吃」之類的字但看不出是誰，請手動調整這筆的分攤對象");
      among = known.filter(function (n) { return ex.indexOf(n) < 0; });
      if (!among.length) return fail("排除之後沒有人要分，請手動調整");
    } else {
      var seg = br ? br[1] : segM ? segM[1] : "";
      if (seg && !ALL.test(seg)) { var l = who(seg); if (l.length) among = l; }
    }
    // 說明：去掉付款片語、金額、幣別、括號、日期
    var desc = noParen;
    if (pm) desc = desc.replace(pm[0], " ");
    desc = desc.replace(/分\s*\d+\s*期/g, " ").replace(DATE_RE, " ").replace(PHONE_RE, " ").replace(/\d[\d,]*(\.\d+)?(\s*(萬|千|百)\s*\d*)*(\s*x\s*\d+)?/gi, " ");
    CUR.forEach(function (c) { desc = desc.replace(new RegExp(c[1].source, "gi"), " "); });
    if (segM) desc = desc.replace(segM[0], " ");
    if (exclText && !br) desc = desc.replace(exclText, " ");
    desc = desc.split(payer).join(" ").replace(/[元塊$]|大家|全部人|所有人|每個人|一起/g, " ").replace(/^\s*(我|了|的)\s*/, "")
      .replace(/[\s:,。.!！~～]+/g, " ").trim();
    if (!desc || desc.length < 1) desc = "支出";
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
    var w = names.map(function (n) { var x = !weights || weights[n] === undefined || weights[n] === null || weights[n] === "" ? 1 : Number(weights[n]); return isFinite(x) && x > 0 ? Math.round(x * 1000) : 0; });
    var sw = w.reduce(function (a, b) { return a + b; }, 0);
    if (sw <= 0) { w = names.map(function () { return 1; }); sw = names.length; }
    var base = [], rem = [], used = 0;
    names.forEach(function (n, i) {
      var p = total * w[i], f = Math.floor(p / sw);
      base.push(f); used += f; rem.push({ i: i, r: p - f * sw });
    });
    rem.sort(function (a, b) { return (b.r - a.r) || (a.i - b.i); });
    for (var k = 0; k < total - used; k++) base[rem[k % rem.length].i] += 1;
    var o = {}; names.forEach(function (n, i) { o[n] = base[i]; }); return o;
  }

  /* inp: {members:[..], base:"TWD", rates:{JPY:0.21}, mode:"equal"|"weight", weights:{name:n},
          items:[{payer, amount, currency, among:null|[..]}]}
     回傳 {ok, error, totalBase, paid:{}, owed:{}, net:{}, transfers:[{from,to,amount}], rows:[{base}]}（金額單位：元，兩位小數） */
  function settle(inp) {
    var members = inp.members.filter(function (m, i, a) { return m && a.indexOf(m) === i; });
    var paid = {}, owed = {}, rows = [], missing = [];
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
    var net = {}, total = 0;
    members.forEach(function (m) { net[m] = paid[m] - owed[m]; total += paid[m]; });
    var transfers = minTransfers(members, net);
    function toYuan(o) { var r = {}; for (var k in o) r[k] = o[k] / 100; return r; }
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
