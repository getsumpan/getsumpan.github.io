/* 分帳結算：貼上文字自動拆帳、多幣別換算、依人數或比例分攤，n 個人最多轉 n−1 次。
   全部在瀏覽器計算，不連任何伺服器。Node 也能 require（測試用）。
   解析原則：只接受看得懂的寫法；不確定的行不加入並說明原因。解析結果會先列給使用者確認，確認後才加入帳目。 */
(function (root) {
  "use strict";
  var CUR = [
    ["JPY", /日幣|日圓|日元|円|JPY|¥|￥/i], ["KRW", /韓元|韓幣|韓圜|KRW|₩/i], ["USD", /美金|美元|USD|US\$|鎂|(\d\s*)刀(?![^\s\d,.])/i],
    ["EUR", /歐元|EUR|€|(\d\s*)歐(?![^\s\d,.])/i], ["HKD", /港幣|港元|港紙|HKD/i], ["CNY", /人民幣|RMB|CNY/i], ["THB", /泰銖|THB/i],
    ["VND", /越南盾|越盾|VND/i], ["SGD", /新加坡幣|新幣|SGD/i], ["MYR", /令吉|馬幣|MYR/i], ["GBP", /英鎊|GBP|£|(\d\s*)磅(?![^\s\d,.])/i],
    ["AUD", /澳幣|澳元|AUD/i], ["TWD", /新台幣|新臺幣|台幣|臺幣|TWD|NTD|NT\$/i]
  ];
  var CUR_NAME = { TWD: "台幣", JPY: "日幣", KRW: "韓元", USD: "美金", EUR: "歐元", HKD: "港幣", CNY: "人民幣", THB: "泰銖",
                   VND: "越南盾", SGD: "新幣", MYR: "馬幣", GBP: "英鎊", AUD: "澳幣" };
  var CODES = /^(JPY|KRW|USD|EUR|HKD|CNY|RMB|THB|VND|SGD|MYR|GBP|AUD|TWD|NTD)$/i;
  // 不認得的幣別：寧可略過，也不要當成台幣
  var CUR_UNKNOWN = /幣|披索|瑞郎|法郎|克朗|盧布|盧比|里拉|盾|加元|紐元|\b(yen|won|peso|baht|rupees?|dollars?|euros?)\b|\d\s*[A-Z]{3}\b/;
  var PAY = "(?:先付了|先付|付了|付款|付|先墊了|先墊|墊了|墊付|墊|出了|出錢|出(?![去來發現門國差])|買單|結帳|刷卡|刷了|刷)";
  var SKIP = /打\s*[\d.]+\s*折|[\d.]\s*折|\+\s*\d+(\.\d+)?\s*(%|％|趴)|轉.{0,8}給|轉帳|轉(你|妳|我|他|她)|還(?!有|要|沒|是|在|好|蠻|滿|挺)|借|已轉|請客|請大家|我請|請的|收到|欠|付我|給我|匯給|匯款|補\s*[\d給]|找\s*[^\s\d]{0,6}\s*\d|少\s*\d|你的\s*\d|給\s*[^\s\d]{1,8}\s*\$?\d|\d\s*\S*\s*給\s*[^\s\d]{1,8}\s*$/;
  var QUESTION = /[嗎？?]\s*$|房間|房號|門牌|集合|地址|座位|航班|班次|要不要|對吧|好不好|多少|幾塊|可以嗎|預算|大概|漲到|漲了|報價|要訂|想訂|一晚\s*\d|一張\s*\d/;
  var PER_HEAD = /每人|一人|一個人|每個人|每位|一位\s*\d|每個\s*\d|單人|人均|平均|\/\s*人|各\s*\d|各付/;
  var ALL = /大家|全部人|所有人|全員|每個人|我們|平分/;
  var EXCL_POST = "沒吃|沒喝|沒去|沒來|沒到|沒搭|沒坐|沒點|沒參加|不在|缺席|不吃|不喝|吃素|不用分|不分|不用付|不用出|除外|不算|以外";
  var EXCL_PRE = "不含|除了|扣掉|扣除|不算|沒有|不包括|不包含|沒";
  var NEG_END = /(沒|不用|還沒|忘了|應該|該|要|會|想|可以|誰|得|需要|記得)$/;
  var PRONOUN = /你|妳|他|她|誰|自己|店家|老闆|對方|大家|有人|某人/;
  // 名字後面的副詞（「我也付了」「小明已經付了」）；只有副詞沒有人 → 看不出誰付
  var ADV_END = /(後來|這邊|這裡|那邊|早上|中午|晚上|上次|那天|這次|順便|一次|其實|刷卡|用卡|也|剛剛|剛才|剛|已經|已|有|昨天|昨晚|前天|今天|另外|先|只|都|又|就|總共|一共|一起|全部|現金|用現金|直接)+$/;
  var FUTURE = /明天|後天|到時候?|等等|等一下|待會|晚點|之後|下次|現場|再|還要|會|要/;
  // 沒有付款動詞時，這些字代表不是一筆新支出（總數、轉帳回報、退款、代號等）
  var NOVERB_SKIP = /總共|合計|小計|共計|一共|總計|總額|轉了|轉好|轉過|已轉|我轉|等等轉|匯了|已匯|匯好|匯過|退款|退費|退了|^\s*(剩|收)|代號|車牌|密碼|驗證碼|月台|第\s*\d|帳號|編號|電話\s*\d|^\s*(好+[喔啊的耶唷呀]*|哈+|嗯+|讚|對|ok)(\s|\d|$)|\+\s*1(\s|$)/i;
  var TIMEW = /^(是|由|今天|剛剛|剛才|昨天|昨晚|晚上|中午|早上|然後|另外|還有|先)+/;
  // 數量單位：只有不大於 99 的數字接這些字才當數量（「3200 晚餐」是金額，「2 晚」是數量）
  var QTY_UNIT = /^\s*(個人|人份|人|位|杯|張|份|晚|天|夜|期|小時|個|次|碗|瓶|件|台(?!幣)|間|歲|號|樓|折|成|趟|包|盒|罐|顆|公斤|kg|km|公里|分鐘|點|度|樣|道|串|片|本|套)/i;
  var CN_NUM = { "一": 1, "兩": 2, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10 };
  var BRANDS = [[/7\s*-?\s*11|7-ELEVEN/gi, "小七"], [/50嵐/g, "五十嵐"], [/85度C/gi, "八五度C"], [/3M/g, "三M"], [/101(?=\s*(大樓|觀景|門票))/g, "台北一〇一"]];

  function fullToHalf(s) {
    return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[Ａ-Ｚａ-ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/，/g, ",").replace(/．/g, ".").replace(/（/g, "(").replace(/）/g, ")").replace(/：/g, ":").replace(/　/g, " ")
      .replace(/＄/g, "$").replace(/[×＊*]/g, "x").replace(/＋/g, "+").replace(/？/g, "?").replace(/／/g, "/");
  }
  var DATE_RE = /\d{1,4}\s*[\/年]\s*\d{1,2}(\s*[\/月]\s*\d{1,2}\s*日?)?|\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{1,2}:\d{2}(:\d{2})?/g;
  var PHONE_RE = /\d{2,4}-\d{2,4}(-\d{2,6})*|\d{8,}/g;
  function cjk(tok) {   // 「1萬2千」「1萬2」「2百」「1.5萬」「3千5」→ 數值
    var re = /(\d+(?:\.\d+)?)\s*(萬|千|百)?/g, m, total = 0, prev = null, NEXT = { "萬": 1000, "千": 100, "百": 10 }, MUL = { "萬": 10000, "千": 1000, "百": 100 };
    while ((m = re.exec(tok))) {
      var v = Number(m[1]);
      if (m[2]) { total += v * MUL[m[2]]; prev = m[2]; } else { total += prev ? v * NEXT[prev] : v; prev = null; }
    }
    return total;
  }
  /* 找出行內所有金額候選 [{v}|{neg}|{bad}]。括號、日期、時間、電話、帳號、百分比、「匯率 32」「分 3 期」先排除。 */
  function amounts(s) {
    var blank = function (x) { return "\u0002".repeat(x.length); };
    s = s.replace(/\([^)]*\)/g, blank).replace(DATE_RE, blank).replace(PHONE_RE, blank)
         .replace(/(匯率|分)\s*\d+(\.\d+)?/g, blank).replace(/\d+(\.\d+)?\s*(%|％|趴)/g, blank);
    var re = /(\.?\d[\d,]*(?:\.\d+)?)((?:\s*(?:萬|千|百)\s*\d*)*)(\s*[kK](?![a-zA-Z]))?/g, m, out = [];
    while ((m = re.exec(s))) {
      var raw = m[0], start = m.index, end = start + raw.length, after = s.slice(end), before = s.slice(0, start);
      if (/(^|[^\d\s])\s*-\s*$/.test(before) || /^\s*-\s*$/.test(before)) { out.push({ neg: true }); continue; }
      if (/\d[^\s\d]{0,4}\s*x\s*$/i.test(before)) continue;                         // 「600x2」的 2 由 600 處理
      if (/^\./.test(m[1]) || /\.\d{3,}/.test(m[1]) || /^\d{1,3}(\.\d{3})+$/.test(m[1])) { out.push({ bad: true }); continue; }
      var letters = after.match(/^([a-zA-Z]+)/);
      if (letters && !/^x/i.test(letters[1]) && !CODES.test(letters[1])) { out.push({ bad: true }); continue; }   // 「2w」「32oo」
      var v = m[3] ? Number(m[1].replace(/,/g, "")) * 1000 : /[萬千百]/.test(raw) ? cjk(raw) : Number(m[1].replace(/,/g, ""));
      if (!m[2] && !m[3] && v <= 99 && QTY_UNIT.test(after)) continue;            // 數量，不是金額
      var mul = after.match(/^\s*([^\s\d]{0,4}?)\s*x\s*(\d{1,2})(?!\d)/i);          // 「600x2」「500日幣x3」
      if (mul) { v = v * Number(mul[2]); re.lastIndex = end + mul[0].length; }
      v = Math.round(v * 100) / 100;
      if (!(v > 0) || !isFinite(v)) { out.push({ bad: true }); continue; }
      out.push({ v: v });
    }
    return out;
  }
  function findAmount(s) { var c = amounts(s); return c.length === 1 && c[0].v ? c[0].v : 0; }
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
  function stripNames(s, members) {
    members.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) { if (n) s = s.split(n).join(" "); });
    return s;
  }
  function fail(reason) { return { ok: false, reason: reason }; }
  function headCount(s) {
    var m = s.match(/共\s*(\d{1,2}|[一兩二三四五六七八九十])\s*(個人|人|個|位)/) ||
            s.match(/(\d{1,2}|[一兩二三四五六七八九十])\s*(個人|人|個|位)\s*(?:平|一起|均)?分/) ||
            s.match(/(?:\s|^)(\d{1,2}|[一兩二三四五六七八九十])\s*(個人|人|位)\s*$/);
    return m ? (CN_NUM[m[1]] || Number(m[1])) : 0;
  }

  /* 把一行文字拆成一筆帳。members：目前成員；me：「我」是誰；base：主幣別。
     回傳 {ok, payer, amount, currency, desc, among(null=全部), newNames, reason} */
  function parseLine(raw, members, me, base) {
    var line = fullToHalf(raw).trim(), speaker = "";
    if (!line) return fail("空白");
    // LINE 匯出格式：「20:12\t小明\t訊息」「(日期) 20:12 小明 訊息」；或「小明: 訊息」
    var tab = line.split("\t"), sp;
    if (tab.length >= 3 && /^(上午|下午)?\s*\d{1,2}:\d{2}/.test(tab[0])) { speaker = tab[1].trim(); line = tab.slice(2).join(" "); }
    else if ((sp = line.match(/^(?:\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}\S*\s+)?(?:上午|下午)?\s*\d{1,2}:\d{2}\s+(\S{1,12})\s+(.+)$/))) { speaker = sp[1]; line = sp[2]; }
    else {
      var colon = line.match(/^([^\s:\d]{1,12})\s*:\s*(.+)$/);
      if (colon && !/^(備註|說明|註|PS|總計|合計|小計|金額|日期|時間)$/i.test(colon[1])) { speaker = colon[1]; line = colon[2]; }
      else if (colon) return fail("看不出是誰付的，請寫成「小明付 晚餐 3200」");
    }
    speaker = speaker.replace(/^@/, "");
    if (speaker && members.indexOf(speaker) < 0 && (PRONOUN.test(speaker) || speaker.length > 8)) speaker = "";
    BRANDS.forEach(function (b) { line = line.replace(b[0], b[1]); });
    line = line.replace(/@\S+/g, " ").trim();
    if (SKIP.test(line)) return fail("看起來是還款、借錢、欠款或請客，略過");
    if (QUESTION.test(line)) return fail("看起來是在討論或詢問，不是已付的帳，略過");
    if (PER_HEAD.test(line)) return fail("寫的是每人金額，請改寫總額（例如「小明付 KTV 1500」）");
    var cands = amounts(line);
    if (!cands.length) return fail("找不到金額");
    if (cands.some(function (x) { return x.neg; })) return fail("有負數，看不懂是退款還是什麼，請手動新增");
    if (cands.some(function (x) { return x.bad; })) return fail("看不懂金額的寫法，請寫成一般數字，例如 3200 或 1.2萬");
    if (cands.length > 1) return fail("一行有好幾個金額，請一行只寫一筆（例如把晚餐和小費分兩行）");
    var amount = cands[0].v, currency = findCurrency(line, base);
    if (!currency) return fail("不認得的幣別，請改成台幣、日幣、韓元、美金等，或手動新增");
    var known = members.slice(), newNames = [], payer = "", consumed = [], presumed = false;
    var noParen = line.replace(/\([^)]*\)/g, " ");
    var meName = speaker || me;
    function who(s) {   // 片語裡的人：已知成員＋「我」
      var n = namesIn(s.replace(/我們/g, " ").replace(/我/g, "\u0001"), known);
      if (/(^|[^們])我(?!們)/.test(s)) { if (!meName) return null; n.push(meName); }
      return n.filter(function (x, i, a) { return a.indexOf(x) === i; });
    }
    function leftover(s) { return stripNames(s, known).replace(/我們|我|[、,\/\s和跟與及+的只有就由]|一起|平?分|均分|\u0001/g, ""); }

    // ---- 分攤對象 ----
    var among = null, br = line.match(/\(([^)]*)\)/), exText = null, m;
    var exPost = noParen.match(new RegExp("([^\\s\\d,]{1,20}?)\\s*(" + EXCL_POST + ")")), exPre = noParen.match(new RegExp("(" + EXCL_PRE + ")\\s*([^\\s\\d,]{1,20})"));
    var brEx = br && new RegExp(EXCL_PRE + "|" + EXCL_POST).test(br[1]);
    if (brEx) exText = br[1]; else if (exPost) exText = exPost[1]; else if (exPre && namesIn(exPre[2], known).length) exText = exPre[2];
    else if (exPre && exPre[1] !== "沒") exText = exPre[2];
    if (exText !== null) {
      var ex = who(exText);
      if (ex === null) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」");
      if (!ex.length) {
        if (!(brEx && /^(不含|含)\s*(小費|服務費|稅|運費|停車費)?$/.test(br[1].trim()))) return fail("有「不含、沒吃」之類的字，但看不出是誰，請手動調整這筆的分攤對象");
      } else {
        consumed = consumed.concat(ex);
        among = known.filter(function (n) { return ex.indexOf(n) < 0; });
        if (!among.length) return fail("排除之後沒有人要分，請手動調整");
      }
    } else if (br) {
      var l = who(br[1]);
      if (l === null) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」");
      if (l.length) {
        var rest = leftover(br[1]);
        if (rest) return fail("括號裡的「" + rest + "」不是成員，請先在「進階」加入，或改寫");
        among = l; consumed = consumed.concat(l);
      }
    } else if ((m = noParen.match(/(?:只有|只算)\s*([^\d]{1,40})$/)) || (m = noParen.match(/([^\s\d][^\d]{0,40}?)\s*(?:平?分|一起分|均分)\s*$/))) {
      var seg = m[1].replace(new RegExp("^.*?" + PAY), "");
      CUR.forEach(function (c) { seg = seg.replace(new RegExp(c[1].source, "gi"), " "); });
      seg = seg.replace(/^[元塊\s]+/, "");
      if (!ALL.test(seg)) {
        var l2 = who(seg);
        if (l2 === null) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」");
        var rest2 = leftover(seg).replace(/^\S*?(\d|[一兩二三四五六七八九十])\s*(個人|人|個|位)$/, "").replace(/^(\d|[一兩二三四五六七八九十])?\s*(個人|人|個|位)?$/, "");
        if (rest2 && l2.length) return fail("分攤對象裡的「" + rest2 + "」不是成員，請先在「進階」加入，或改寫");
        if (l2.length) { among = l2; consumed = consumed.concat(l2); if (/^\s*(跟|和|與)/.test(seg)) among.joinPayer = true; }
      }
    }

    // ---- 付款人 ----
    var pm = noParen.match(new RegExp(PAY)), verbAt = pm ? pm.index : -1;
    if (pm) {
      var pre = noParen.slice(0, verbAt).replace(TIMEW, "").trim(), helper = pre.match(/^(.*?)(幫|替|代)(.*)$/);
      if (helper) {
        var ben = helper[3].trim(), bl = ALL.test(ben) ? [] : who(ben);
        if (bl === null) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」");
        if (!ALL.test(ben) && (!bl.length || leftover(ben))) return fail("看不出是幫誰付的，請手動新增");
        if (bl.length) { if (among) return fail("分攤對象寫了兩次，請手動調整"); among = bl; consumed = consumed.concat(bl); }
        pre = helper[1].trim();
      }
      var afterVerb = noParen.slice(verbAt + pm[0].length);
      var afterHit = namesIn(afterVerb.replace(/^\s+/, "").slice(0, 8), known);
      if (afterHit.length && afterVerb.replace(/^\s+/, "").indexOf(afterHit[0]) === 0 && /^\s*[^\s\d]{1,8}\s*\$?\d/.test(afterVerb) && !/^\s*\S+\s+\S/.test(afterVerb.split(/\d/)[0])) return fail("看起來是付錢給某人（還款），略過");
      if (helper && !pre) { if (!meName) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」"); payer = meName; }
      else {
        // 未來式只看名字（或「我」）到動詞之間的字，品項裡的「演唱會」「現場票」不算
        var h0 = namesIn(pre, known), lastN = h0.length ? h0[h0.length - 1] : (/我(?!們)/.test(pre) ? "我" : ""), futText = lastN ? pre.slice(pre.lastIndexOf(lastN) + lastN.length) : pre;
        if (NEG_END.test(pre) || FUTURE.test(futText) || /(^|[^後回])來$/.test(futText)) return fail("看起來還沒付或是在討論，略過");
        var beforeN = lastN ? pre.slice(0, pre.lastIndexOf(lastN)) : "";
        if (/(明天|後天|到時候?|等等|等一下|待會|晚點|之後|下次|改天|如果|假如|要是|換)\s*(再|換|由)?\s*$/.test(beforeN)) return fail("看起來還沒付或是在討論，略過");
        if (/不是|以為|是不是|好像|可能/.test(pre)) return fail("看起來不確定是誰付的，略過");
        var preRaw = pre;
        pre = pre.replace(ADV_END, "").trim();
        if (preRaw && !pre) return fail("看不出是誰付的，請寫名字，例如「小明付」");
        var hit = namesIn(pre, known);
        if (hit.length + (/(^|[^們])我/.test(stripNames(pre, known)) ? 1 : 0) > 1 || hit.length && /[跟和與及、+]/.test(stripNames(pre, known))) return fail("好像是兩個人一起付的，請拆成兩行，各寫各付多少");
        if (PRONOUN.test(stripNames(pre, known))) return fail("看不出是誰付的，請寫名字，例如「小明付」");
        if (hit.length === 1 && pre.slice(-hit[0].length) === hit[0]) payer = hit[0];
        else if (!hit.length && (/(^|[^們])我(?!們)/.test(pre) || /^我們$/.test(pre))) { if (!meName) return fail("看不出「我」是誰，請先在「進階」選「對話裡的我是誰」"); payer = meName; if (!/(^|[^們])我$/.test(pre)) presumed = true; }   // 「我這邊付了」確定；「我媽付了」先當我付但預設不勾
        else if (!hit.length && pre && speaker) { payer = speaker; presumed = true; }   // 「小美: 晚餐付了 3200」→ 推定發話者，預設不勾
        else if (!hit.length && /^[^\s\d,.:()、\/$]{2,6}$/.test(pre) && !/^(後來|最後|線上|網路|公費|訂金|預先|現場|剛好|結果|然後|所以)$/.test(pre) && verbAt === noParen.search(/\S/) + pre.length) payer = pre;   // 行首新名字＋付（預覽預設不勾）
        else if (!pre && meName) payer = meName;
        else return fail("看不出是誰付的，請寫成「小明付 …」");
      }
    } else {
      // 沒有付款動詞：只接受「品項 金額 名字」（名字在最後），或發話者打「品項 金額」
      var outsideNames = namesIn(noParen, known).filter(function (n) { return consumed.indexOf(n) < 0; });
      var tail = noParen.replace(new RegExp("\\S*(" + EXCL_POST + ").*$"), "").trim();
      var lead = outsideNames.length === 1 && noParen.indexOf(outsideNames[0]) === 0 && /^\s/.test(noParen.slice(outsideNames[0].length));
      if (lead && /^[^\d]{1,20}\s*[\d,.萬千百kK]+\s*[^\s\d]{0,4}(\s|$)/.test(noParen.slice(outsideNames[0].length).trim() + " ")) payer = outsideNames[0];
      else if (outsideNames.length === 1 && (tail.match(/(\S+)$/) || [])[1] === outsideNames[0] && /^[^\d]{1,20}\s*[\d,.萬千百kK]+\s*\S{0,4}\s*\S+$/.test(tail)) { payer = outsideNames[0]; if (speaker && speaker !== payer) presumed = true; }
      else if (!outsideNames.length && speaker && NOVERB_SKIP.test(noParen)) return fail("看起來是總數、轉帳回報或閒聊，不是新的支出，略過");
      else if (!outsideNames.length && speaker && !/[^\s\d我,.:萬千百kK$元塊]{2}/.test(noParen.replace(/我們/g, "").replace(/[\d,.]+/g, " "))) return fail("只有金額，看不出買了什麼，略過");
      else if (!outsideNames.length && speaker && /^[^\d]{1,20}[\d,.萬千百kK]+\s*[^\s\d]{0,4}$/.test(tail.replace(new RegExp("(" + EXCL_PRE + ")\\s*\\S*$"), "").trim().replace(/(只有|只算).*$|[^\s\d]*\s*(平?分|一起分|均分)\s*$/, "").trim())) { payer = speaker; presumed = true; }
      else if (outsideNames.length > 1) return fail("出現好幾個名字，看不出是誰付的，請寫成「小明付 …」");
      else return fail(speaker ? "看起來不像付款訊息；是付款的話請寫「付」，例如「我付了晚餐 3200」" : "看不出是誰付的，請在行首寫名字，例如「小明付」");
    }
    if (!payer) return fail("看不出是誰付的，請在行首寫名字，例如「小明付」");
    if (known.indexOf(payer) < 0) { known.push(payer); newNames.push(payer); }
    if (among && among.joinPayer) { among = [payer].concat(among.filter(function (n) { return n !== payer; })); }
    // 金額後面還有沒被認出的成員名字 → 不確定
    var stray = namesIn(noParen, known).filter(function (n) { return n !== payer && consumed.indexOf(n) < 0; });
    if (stray.length) return fail("「" + stray.join("、") + "」出現在訊息裡，看不出是付款人還是分攤對象，請改寫或手動新增");
    var hc = headCount(noParen);
    if (hc && hc !== (among ? among.length : known.length)) return fail("寫「" + hc + " 人」，但對應到 " + (among ? among.length : known.length) + " 位成員，請確認名單或手動調整");
    // 說明：去掉付款片語、金額、幣別、括號、日期、分攤片語
    function cleanDesc(desc) {
    desc = desc.replace(/分\s*\d+\s*期/g, " ").replace(DATE_RE, " ").replace(PHONE_RE, " ")
      .replace(/\d[\d,]*(\.\d+)?(\s*(萬|千|百)\s*\d*)*(\s*[kK](?![a-zA-Z]))?(\s*[^\s\d]{0,4}?\s*x\s*\d{1,2})?/gi, " ");
    CUR.forEach(function (c) { desc = desc.replace(new RegExp(c[1].source, "gi"), " "); });
    desc = desc.replace(/(只有|只算).*$/, " ").replace(/[^\s]*\s*(平?分|一起分|均分)\s*$/, " ").replace(new RegExp("(" + EXCL_PRE + ")\\s*\\S*|\\S*\\s*(" + EXCL_POST + ")", "g"), " ");
    desc = stripNames(desc, known).replace(/[元塊$]|大家|全部人|所有人|每個人|一起|共\s*\S*人/g, " ").replace(/^\s*(我|了|的)\s*/, "")
      .replace(/[\s:,。.!！~～]+/g, " ").trim();
    return desc; }
    var desc = cleanDesc(pm ? noParen.slice(verbAt + pm[0].length) : noParen);
    // 付款動詞後面沒有品名（「晚餐我先付 2,400」「油錢 1800 我付的」）→ 改用動詞前面的名詞
    if (!desc && pm) desc = cleanDesc(noParen.slice(0, verbAt)).replace(/\s*(我|先|也|有|已經?|剛剛?|幫忙?|幫大家|這邊|那邊)+\s*$/, "").replace(/^\s*(我|了|的)\s*/, "").trim();
    if (!desc) desc = "支出";
    if (desc.length > 30) desc = desc.slice(0, 30);
    if (among) among = among.slice();
    return { ok: true, payer: payer, amount: amount, currency: currency, desc: desc, among: among, newNames: newNames, presumed: presumed };
  }

  function parseText(text, members, me, base) {
    var mem = members.slice(), out = [], skipped = [], added = [];
    String(text).split(/\r?\n/).forEach(function (raw, i) {
      if (!raw.trim()) return;
      var r = parseLine(raw, mem, me, base);
      if (r.ok) { r.line = i + 1; r.text = raw.trim().slice(0, 60); r.raw = raw.trim(); r.newNames.forEach(function (n) { if (mem.indexOf(n) < 0) { mem.push(n); added.push(n); } }); out.push(r); }
      else skipped.push({ line: i + 1, text: raw.trim().slice(0, 40), raw: raw.trim(), reason: r.reason });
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
