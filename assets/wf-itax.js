/* Sumpan 綜所稅：網頁完整版介面（G1 規格 T-01～T-12）
 * 免費：SumpanIncomeTax.calc（/assets/itax.js，6 種算法）。完整版：解鎖後 window.SumpanPaid.p2（10 種、三情境、最低稅負）。
 * 輸入只存在這台裝置（localStorage），不上傳。結論用語：「試算稅額最低」，不寫「最省」。 */
(function () {
  "use strict";
  var SK = "sumpan.wf.itax";
  var PF = ["wage", "int", "div", "oth"], PP = ["rentinc", "prof", "wh", "ins", "soc", "nhi", "med", "edu"];
  var HHK = ["item_total", "don", "don_gov", "disaster", "mort", "rent", "ovs", "ins_pay", "unl", "noncash"];
  var FREE_REL = 4, PAID_REL = 6;
  function person(o) { var p = { inc: true, age70: false, minor: false, dis: false, ltc: false, pre: false }; PF.concat(PP).forEach(function (k) { p[k] = 0; }); return Object.assign(p, o || {}); }
  function hhDef() { var h = { own: false }; HHK.forEach(function (k) { h[k] = 0; }); return h; }
  function def() { return { sc: 0, base: { year: 115, married: false, persons: [person({ wage: 800000, int: 20000 }), person()], hh: hhDef() }, ov: [{}, {}, {}] }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(SK) || "null");
      if (s && s.base && Array.isArray(s.base.persons) && s.base.persons.length >= 2 && Array.isArray(s.ov) && s.ov.length === 3) {
        var d = def();   // 讀回時逐欄檢查型別，壞資料就用預設
        var fix = function (v, dv) { return typeof dv === "number" ? (typeof v === "number" && isFinite(v) && v >= 0 ? Math.min(Math.round(v), 1000000000) : dv) : typeof dv === "boolean" ? (typeof v === "boolean" ? v : dv) : dv; };
        var pd = person(), hd = hhDef();
        d.base.persons = s.base.persons.slice(0, 2 + PAID_REL).map(function (q) { var p = person(); Object.keys(pd).forEach(function (k) { p[k] = fix(q && q[k], pd[k]); }); return p; });
        Object.keys(hd).forEach(function (k) { d.base.hh[k] = fix(s.base.hh && s.base.hh[k], hd[k]); });
        d.base.married = typeof s.base.married === "boolean" ? s.base.married : false;
        d.base.year = s.base.year === 114 ? 114 : 115;
        d.sc = s.sc === 1 || s.sc === 2 ? s.sc : 0;
        d.ov = s.ov.map(function (o) {
          var n = {}; if (!o || typeof o !== "object") return n;
          Object.keys(o).forEach(function (k) {
            var v = o[k], a = k.split("."), dv;
            if (k === "married") dv = false; else if (k === "year") { if (v === 114 || v === 115) n[k] = v; return; }
            else if (a[0] === "hh" && a[1] in hd) dv = hd[a[1]];
            else if (/^p\d+$/.test(a[0]) && a[1] in pd && +a[0].slice(1) < d.base.persons.length) dv = pd[a[1]];
            else return;
            if (typeof v === typeof dv && (typeof v !== "number" || (isFinite(v) && v >= 0))) n[k] = v;
          }); return n;
        });
        return d;
      }
    } catch (e) { /* 無 */ }
    return def();
  }
  var S = load();
  function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) { /* 私密瀏覽：只在本次有效 */ } }
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function wan(n) { return n === 0 ? "0" : (n % 10000 === 0 || n >= 100000 ? (n / 10000).toLocaleString("en-US", { maximumFractionDigits: 1 }) + " 萬" : fmt(n) + " 元"); }
  function money(v) { return v < 0 ? "可退 " + fmt(-v) : fmt(v); }
  function P2() { return window.SumpanPaid && window.SumpanPaid.p2; }
  function cs() { return P2() ? S.sc : 0; }
  function maxRel() { return P2() ? PAID_REL : FREE_REL; }

  // 路徑：married、year、pN.key、hh.key；情境二、三只存「和情境一不同」的值
  function baseGet(path) {
    var a = path.split(".");
    if (a.length === 1) return S.base[a[0]];
    if (a[0] === "hh") return S.base.hh[a[1]];
    var p = S.base.persons[+a[0].slice(1)]; return p ? p[a[1]] : undefined;
  }
  function baseSet(path, v) {
    var a = path.split(".");
    if (a.length === 1) S.base[a[0]] = v; else if (a[0] === "hh") S.base.hh[a[1]] = v; else S.base.persons[+a[0].slice(1)][a[1]] = v;
  }
  function get(path, s) { s = s === undefined ? cs() : s; return s > 0 && Object.prototype.hasOwnProperty.call(S.ov[s], path) ? S.ov[s][path] : baseGet(path); }
  function isOv(path) { var s = cs(); return s > 0 && Object.prototype.hasOwnProperty.call(S.ov[s], path); }
  function put(path, v) {
    var s = cs();
    if (s === 0) baseSet(path, v);
    else if (baseGet(path) === v) delete S.ov[s][path]; else S.ov[s][path] = v;
  }

  // 計算
  function build(s) {
    var n = S.base.persons.length, rel = Math.min(n - 2, maxRel()), persons = [];
    for (var i = 0; i < 2 + rel; i++) {
      var o = {}; Object.keys(S.base.persons[i]).forEach(function (k) { o[k] = get("p" + i + "." + k, s); });
      persons.push(o);
    }
    persons[0].inc = true; persons[1].inc = !!get("married", s);
    var hh = {}; HHK.concat(["own"]).forEach(function (k) { hh[k] = get("hh." + k, s); });
    return { year: get("year", s), persons: persons, hh: hh };
  }
  function run(s) {
    var x = build(s), r = P2() ? P2().calc(x.year, x.persons, x.hh, true) : window.SumpanIncomeTax.calc(x.year, x.persons, { item_total: x.hh.item_total });
    x.r = r; return x;
  }
  var NM = { m0: "全部合併", s1: "本人薪資分開", s2: "配偶薪資分開", a1: "本人所得全分開", a2: "配偶所得全分開" };
  var DM = { M: "股利合併", S: "股利分開" };
  var ORDER = ["m0M", "m0S", "s1M", "s1S", "s2M", "s2S", "a1M", "a1S", "a2M", "a2S"];
  function mname(k) { return NM[k.slice(0, 2)] + "・" + DM[k.slice(2)]; }

  // 選項
  var M = function (a) { return a.map(function (v) { return [v, wan(v)]; }); };
  var Z = function (a) { return [[0, "沒有"]].concat(M(a)); };
  var F = {
    married: { t: "怎麼申報？", w: "跟配偶一起報就選「夫妻合併」", o: [[false, "單身"], [true, "夫妻合併"]] },
    year: { t: "算哪一年的所得？", w: "115 年度＝2026 年的所得，2027 年 5 月申報", o: [[114, "114 年度"], [115, "115 年度"]] },
    wage: { t: "的薪水一年多少？", w: "含年終獎金", o: Z([300000, 500000, 800000, 1200000, 2000000]), num: true },
    div: { t: "的股利一年多少？", w: "看 54C 扣繳憑單的股利合計", o: Z([50000, 100000, 300000, 600000, 1000000]), num: true },
    int: { t: "的利息一年多少？", w: "存款利息；全家 27 萬以內可全額扣除", o: Z([10000, 50000, 270000]), num: true },
    oth: { t: "的其他所得一年多少？", w: "稿費、獎金、退休金等（不含租金、執行業務）", o: Z([100000, 300000, 600000]), num: true },
    rentinc: { t: "的租金收入一年多少？", w: "會自動減 43% 必要費用", o: Z([120000, 240000, 360000]), num: true },
    prof: { t: "的執行業務等所得淨額？", w: "已減必要費用後的金額", o: Z([100000, 300000, 600000]), num: true },
    wh: { t: "已扣繳的稅額？", w: "各張扣繳憑單的扣繳稅額合計", o: Z([10000, 30000, 60000, 100000]), num: true, unit: "元" },
    ins: { t: "的人身保險費？", w: "壽險、健康險等；每人上限 2.4 萬", o: Z([12000, 24000, 50000]), num: true, unit: "元" },
    soc: { t: "的勞保等社會保險費？", w: "勞保、就保、國民年金等；115 年度起不限金額", o: Z([10000, 20000, 30000]), num: true, unit: "元" },
    nhi: { t: "的健保費？", w: "全年健保費（含補充保費）", o: Z([10000, 20000, 30000]), num: true, unit: "元" },
    med: { t: "的醫藥生育費？", w: "保險給付以外自付的部分", o: Z([10000, 50000, 100000]), num: true, unit: "元" },
    edu: { t: "的大專學費？", w: "限子女，每人最多扣 2.5 萬", o: Z([25000]), num: true, unit: "元" },
    item_total: { t: "列舉扣除額合計多少？", w: "保險費、醫藥費、捐贈、房貸利息等；比標準扣除額少就自動用標準扣除額", o: [[0, "不列舉"]].concat(M([150000, 300000, 500000])), num: true },
    don: { t: "一般捐贈多少？", w: "上限為綜合所得總額 20%", o: Z([10000, 50000, 100000]), num: true, unit: "元" },
    don_gov: { t: "政府與不限額捐贈多少？", w: "捐給政府、國防、勞軍等，沒有上限", o: Z([10000, 50000, 100000]), num: true, unit: "元" },
    disaster: { t: "災害損失多少？", w: "保險未理賠的部分", o: Z([50000, 100000]), num: true, unit: "元" },
    mort: { t: "自用住宅購屋借款利息？", w: "先減儲蓄投資扣除額，上限 30 萬", o: Z([100000, 200000, 300000]), num: true },
    rent: { t: "全年房租多少？", w: "上限 18 萬；有自有住宅不能扣", o: Z([120000, 180000, 240000]), num: true },
    own: { t: "全家有自有住宅嗎？", w: "本人、配偶或受扶養親屬名下有自用住宅", o: [[false, "沒有"], [true, "有"]] },
    ovs: { t: "海外所得多少？", w: "全年合計未滿 100 萬不計入", o: Z([500000, 1000000, 3000000]), num: true },
    ins_pay: { t: "特定保險給付要計入多少？", w: "受益人與要保人不同的人壽、年金保險給付；死亡給付每戶 3,740 萬以下免計，只填超過的部分", o: Z([1000000, 5000000, 10000000]), num: true },
    unl: { t: "未上市櫃股票交易所得？", w: "含私募基金", o: Z([1000000, 5000000]), num: true },
    noncash: { t: "非現金捐贈多少？", w: "有列舉才會計入", o: Z([100000, 1000000]), num: true }
  };
  var KEEP = { div: 1, rentinc: 1, ins: 1, soc: 1, item_total: 1, don: 1, mort: 1, rent: 1, own: 1, ovs: 1, ins_pay: 1, noncash: 1, edu: 1 };
  function pname(i) { return i === 0 ? "本人" : i === 1 ? "配偶" : "親屬 " + (i - 1); }
  function key(path) { var a = path.split("."); return a[a.length - 1]; }
  function label(path) {
    var k = key(path), v = get(path);
    if (k === "married") return v ? "夫妻合併" : "單身";
    if (k === "year") return v + " 年度";
    if (k === "own") return v ? "有" : "沒有";
    if (k === "item_total" && P2()) return "依明細";
    return wan(v);
  }

  // 家人卡片
  var openMore = {};
  function blank(path) { return '<button class="blank" type="button" data-f="' + path + '"></button>'; }
  function row(lb, path) { return '<div class="row"><span>' + lb + "</span>" + blank(path) + "</div>"; }
  function chip(path, txt) { return '<button class="chip" type="button" data-t="' + path + '" aria-pressed="false">' + txt + "</button>"; }
  function renderPeople() {
    var box = $("people"), html = "", n = S.base.persons.length, paid = !!P2(), married = !!get("married");
    for (var i = 0; i < n; i++) {
      if (i === 1 && !married) continue;
      var rel = i >= 2, hidden = rel && i - 2 >= maxRel(), on = !rel || get("p" + i + ".inc");
      if (hidden) continue;
      var p = "p" + i + ".";
      html += '<div class="pc' + (on ? "" : " off") + '" data-i="' + i + '"><header><span>' + pname(i) + "</span>" +
        (rel ? '<span>' + chip(p + "inc", "列入扶養") + (cs() === 0 ? ' <button type="button" class="x" data-rm="' + i + '">移除</button>' : "") + "</span>" : "") + "</header>" +
        '<div class="rows">' + row("薪資所得", p + "wage") + row("股利所得", p + "div") + "</div>" +
        '<div class="chips">' + chip(p + "age70", "70 歲以上") + chip(p + "dis", "身心障礙") + (rel ? chip(p + "minor", "未成年子女") : "") +
        (paid ? chip(p + "ltc", "需長期照顧") + chip(p + "pre", "6 歲以下") : "") + "</div>" +
        '<details data-more="' + i + '"' + (openMore[i] ? " open" : "") + "><summary>更多項目</summary>" +
        '<div class="rows">' + row("利息所得", p + "int") + row("其他所得", p + "oth") +
        (paid ? row("租金收入", p + "rentinc") + row("執行業務等", p + "prof") + row("已扣繳稅額", p + "wh") + row("人身保險費", p + "ins") +
          row("勞保等社會保險費", p + "soc") + row("健保費", p + "nhi") + row("醫藥生育費", p + "med") + (rel ? row("大專學費", p + "edu") : "") + "</div>"
          : "</div>" + '<p class="locked" data-lock="1"><span class="lk" aria-hidden="true"></span> 完整版可加：扣繳稅額、保險費、醫藥費、長照、幼兒、學費、租金收入</p>') +
        "</details></div>";
    }
    box.innerHTML = html;
    box.querySelectorAll("details[data-more]").forEach(function (d) { d.addEventListener("toggle", function () { openMore[d.getAttribute("data-more")] = d.open; }); });
    var relN = n - 2;
    $("add-rel").hidden = relN >= maxRel();
    $("rel-note").textContent = relN >= maxRel() ? (paid ? "受扶養親屬最多 6 位。" : "免費版最多 4 位受扶養親屬；完整版最多 6 位。") : "";
  }

  var last = null;
  function render() {
    renderPeople();
    document.querySelectorAll(".blank[data-f]").forEach(function (b) { var f = b.getAttribute("data-f"); b.textContent = label(f); b.classList.toggle("ov", isOv(f)); });
    document.querySelectorAll(".chip[data-t]").forEach(function (b) { var f = b.getAttribute("data-t"); b.setAttribute("aria-pressed", get(f) ? "true" : "false"); b.classList.toggle("ov", isOv(f)); });
    $("sp-part").hidden = !get("married");
    $("item-note").hidden = !P2();
    // 情境切換
    $("sc-bar").hidden = !P2(); $("sc-note").hidden = cs() === 0;
    document.querySelectorAll("#sc-bar button").forEach(function (b) { b.setAttribute("aria-selected", +b.getAttribute("data-sc") === cs() ? "true" : "false"); });

    var x = run(cs()), r = x.r, keys = ORDER.filter(function (k) { return k in r.results; }); last = x;
    $("k").textContent = (cs() > 0 ? "情境" + "一二三"[cs()] + "：" : "") + "在比較的 " + keys.length + " 種算法中，試算稅額最低的是";
    $("best").textContent = NM[r.bestKey.slice(0, 2)];
    $("sub").innerHTML = DM[r.bestKey.slice(2)] + "計稅・" + (r.best < 0 ? "股利可抵減稅額可退 <b>" + fmt(-r.best) + "</b> 元" : "應納稅額 <b>" + fmt(r.best) + "</b> 元");
    var bal = $("bal");
    if (P2()) {
      var WH = r.totals.WH; bal.hidden = false;
      bal.textContent = "已扣繳 " + fmt(WH) + " 元，" + (r.bal > 0 ? "報稅時應補 " + fmt(r.bal) + " 元" : r.bal < 0 ? "報稅時可退 " + fmt(-r.bal) + " 元" : "不用補也不退");
    } else bal.hidden = true;
    var mx = Math.max.apply(null, keys.map(function (k) { return r.results[k]; }).concat([1])), bars = $("bars"); bars.innerHTML = "";
    var sorted = keys.slice().sort(function (a, b) { return r.results[a] - r.results[b]; });
    sorted.forEach(function (k, n) {
      if (!barsAll && n >= 3) return;
      var s = document.createElement("span"), i = document.createElement("i"), b = document.createElement("b"), e = document.createElement("em");
      s.textContent = mname(k); if (k === r.bestKey) { s.className = "on"; b.className = "w"; }
      b.style.width = Math.max(0, r.results[k]) / mx * 100 + "%"; e.textContent = money(r.results[k]);
      i.appendChild(b); bars.appendChild(s); bars.appendChild(i); bars.appendChild(e);
    });
    $("bars-all").hidden = barsAll || sorted.length <= 3; $("bars-all").textContent = "看全部 " + sorted.length + " 種";
    var notes = [], info = r.info[r.bestKey], itemHint = false;
    if (P2()) {
      if (info.amt > 0) notes.push("基本所得額 " + fmt(info.basicIncome) + " 元，基本稅額 " + fmt(info.basicTax) + " 元，比一般所得稅額多，已含最低稅負應補 " + fmt(info.amt) + " 元。");
      if (info.rcUsed) notes.push("長照、房租扣除額已減 " + fmt(r.totals.LTC + r.totals.RENT) + " 元。");
      if (r.totals.LTC + r.totals.RENT > 0 && !info.rcUsed) notes.push("長照、房租扣除額這次沒有減：稅率 20% 以上、股利分開計稅，或基本所得額超過 " + wan(P2().params.same_both_years.amt_exemption) + "時不適用。");
      if (x.hh.own && x.hh.rent > 0) notes.push("有自有住宅，房租不能扣。");
      if (x.hh.mort > 0 && x.hh.rent > 0 && !x.hh.own) notes.push("同時填了房貸利息和房租：租屋期間在境內有房屋時，房租通常不能扣（財政部另有例外規定），請確認。");
      itemHint = x.hh.item_total > r.totals.std && itemZero(x);   // 只在合計高於標準扣除額時提示（G3 複驗 R-1）
      if (itemHint) notes.push("你先前填的列舉扣除額合計 " + fmt(x.hh.item_total) + " 元，完整版不採用，改依明細計算；請把保險費、醫藥費（家人卡片「更多項目」）和捐贈、房貸利息（列舉明細）填進去。");
    }
    var an = $("ans-note"); an.hidden = !notes.length; an.textContent = notes.join("");
    if (P2() && itemHint) { var cb = document.createElement("button"); cb.type = "button"; cb.className = "link"; cb.id = "item-clear"; cb.textContent = "不用了，清除這個合計"; an.appendChild(document.createTextNode(" ")); an.appendChild(cb); }
    renderCaps(x); renderScs(); renderHow(x);
    $("dock").textContent = "最低：" + mname(r.bestKey) + " " + money(r.best) + " 元　看結果 ›";
    save();
  }

  function rentNet(v) {   // 與核心相同：43% 必要費用四捨五入
    var r = Math.round(P2().params.same_both_years.rent_expense_ratio * 10000);
    return v - Math.floor((v * r * 2 + 10000) / 20000);
  }
  function itemZero(x) {   // 完整版的列舉明細全部沒填
    var h = x.hh; if (h.don || h.don_gov || h.disaster || h.mort || h.noncash) return false;
    return !x.persons.some(function (p) { return p.inc && (p.ins || p.soc || p.nhi || p.med); });
  }
  function ndOf(x) {   // 綜合所得總額（不含股利），給捐贈 20% 上限說明用
    var T = P2().params, Y = T.years[String(x.year) === "114" ? "114" : "115"], sb = T.same_both_years;
    return x.persons.filter(function (p) { return p.inc; }).reduce(function (a, p) {
      var rn = rentNet(p.rentinc);
      return a + p.wage - Math.min(p.wage, Y.salary_sp) + p.int + rn + p.prof + p.oth;
    }, 0);
  }
  function renderCaps(x) {
    var ul = $("caps"); ul.innerHTML = ""; if (!P2()) return;
    var r = x.r, sb = P2().params.same_both_years, items = [], inc = x.persons.filter(function (p) { return p.inc; });
    var y114 = String(x.year) === "114";
    if (inc.some(function (p) { return (p.ins + (y114 ? p.soc : 0)) > sb.insurance_cap_per_person; })) items.push("人身保險費" + (y114 ? "（含勞保等）" : "") + "每人上限 2.4 萬，已按上限計。");
    if (x.hh.mort > 0) items.push("購屋借款利息先減儲蓄投資扣除額 " + fmt(r.totals.SAV) + " 元，上限 30 萬。");
    var tot = ndOf(x) + r.totals.DIV;
    if (x.hh.don > Math.round(tot * sb.donation_cap_ratio)) items.push("一般捐贈超過綜合所得總額 20%，以上限計。");
    if (inc.some(function (p) { return p.rentinc > 0; })) items.push("租金收入已自動減 43% 必要費用。");
    var inf = r.info[r.bestKey];
    items.push(inf.itemizedUsed ? "列舉扣除額 " + fmt(inf.deduction) + " 元，比標準扣除額高，已用列舉。" : "列舉扣除額比標準扣除額低，已用標準扣除額 " + fmt(r.totals.std) + " 元。");
    if (x.hh.own && x.hh.rent > 0) items.push("有自有住宅，房租不能扣。");
    items.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
  }
  function renderScs() {
    var ol = $("scs"); ol.innerHTML = ""; if (!P2()) return;
    var b0 = null;
    [0, 1, 2].forEach(function (s) {
      var r = run(s).r, li = document.createElement("li"), a = document.createElement("b"), m = document.createElement("span"), e = document.createElement("em");
      if (s === 0) b0 = r.best;
      a.textContent = "情境" + "一二三"[s];
      m.textContent = mname(r.bestKey) + " " + money(r.best);
      var ch = Object.keys(S.ov[s]).length;
      e.textContent = s === 0 ? "基準" : (ch ? "改 " + ch + " 項・" : "未修改・") + (r.best === b0 ? "相同" : (r.best > b0 ? "多 " : "少 ") + fmt(Math.abs(r.best - b0)));
      if (s === cs()) li.className = "cur";
      li.appendChild(a); li.appendChild(m); li.appendChild(e); li.addEventListener("click", function () { S.sc = s; render(); });
      ol.appendChild(li);
    });
  }
  function renderHow(x) {
    var r = x.r, t = r.totals, k = r.bestKey, inf = r.info[k], paid = !!P2(), rows = [];
    var cnt = x.persons.filter(function (p) { return p.inc; }).length;
    rows.push(["hd", "共同項目", ""]);
    rows.push(["", "列入申報人數", cnt + " 人"]);
    rows.push(["", "免稅額", fmt(t.EX)]);
    rows.push(["", inf.itemizedUsed ? "列舉扣除額" : "標準扣除額", fmt(inf.deduction)]);
    rows.push(["", "薪資特別扣除額（已從薪資減除）", "每人最多 " + fmt((paid ? P2().params : window.SumpanIncomeTax.P).years[String(x.year)].salary_sp)]);
    rows.push(["", "儲蓄投資特別扣除額", fmt(t.SAV)]);
    if (t.DIS) rows.push(["", "身心障礙特別扣除額", fmt(t.DIS)]);
    if (paid) {
      if (t.EDU) rows.push(["", "教育學費特別扣除額", fmt(t.EDU)]);
      if (t.PRE) rows.push(["", "幼兒學前特別扣除額", fmt(t.PRE)]);
      if (t.LTC + t.RENT) rows.push(["", "長照＋房租特別扣除額" + (inf.rcUsed ? "" : "（這次不適用）"), fmt(inf.rcUsed ? t.LTC + t.RENT : 0)]);
      x.persons.forEach(function (p, i) { if (p.inc && p.rentinc > 0) rows.push(["", pname(i) + "租金收入減 43% 必要費用後", fmt(rentNet(p.rentinc))]); });
      if (inf.bl) rows.push(["", "基本生活費差額", fmt(inf.bl)]);
    } else if (t.BL) rows.push(["", "基本生活費差額", fmt(t.BL)]);
    rows.push(["hd", "最低的算法：" + mname(k), ""]);
    rows.push(["", inf.part ? "合併部分所得淨額" : "所得淨額", fmt(inf.rest)]);
    if (inf.part) rows.push(["", "分開計稅部分所得淨額", fmt(inf.part)]);
    rows.push(["", "一般所得稅額" + (k.slice(2) === "S" ? "（含股利 28%：" + fmt(t.SEPT) + "）" : ""), fmt(inf.general)]);
    if (k.slice(2) === "M") rows.push(["", "減：股利可抵減稅額（8.5%，上限 8 萬）", "−" + fmt(t.CR)]);
    if (paid && inf.basicTax > 0) { rows.push(["", "基本所得額", fmt(inf.basicIncome)]); rows.push(["", "基本稅額（超過 " + wan(P2().params.same_both_years.amt_exemption) + "部分 × " + Math.round(P2().params.same_both_years.amt_rate * 100) + "%）", fmt(inf.basicTax)]); }
    if (paid && inf.amt) rows.push(["", "加：最低稅負應補（基本稅額 − 一般所得稅額）", "+" + fmt(inf.amt)]);
    rows.push(["", "應納稅額", money(r.best)]);
    if (paid) { rows.push(["", "減：已扣繳稅額", "−" + fmt(t.WH)]); rows.push(["", r.bal >= 0 ? "應補稅額" : "可退稅額", fmt(Math.abs(r.bal))]); }
    var tb = $("steps"); tb.innerHTML = "";
    rows.forEach(function (w) { var tr = document.createElement("tr"); if (w[0]) tr.className = w[0];
      var a = document.createElement("td"), b = document.createElement("td"); a.textContent = w[1]; b.textContent = w[2];
      tr.appendChild(a); tr.appendChild(b); tb.appendChild(tr); });
  }

  // 底部抽屜
  var cur = null, opener = null, bg = $("bg"), sh = $("sheet"), opts = $("opts");
  function open(path, btn) {
    var k = key(path), f = F[k], who = path.charAt(0) === "p" ? pname(+path.split(".")[0].slice(1)) : "";
    if (k === "item_total" && P2()) { $("caps").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    cur = path; opener = btn;
    $("sh-t").textContent = who + f.t; $("sh-w").textContent = KEEP[k] ? f.w : ""; opts.innerHTML = "";
    f.o.slice(0, 4).forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = o[1];
      b.setAttribute("aria-pressed", get(path) === o[0] ? "true" : "false"); b.onclick = function () { set(o[0]); }; opts.appendChild(b);
    });
    $("own").hidden = !f.num; $("ownv").value = ""; $("ownok").disabled = true; $("ownh").textContent = "";
    unit = f.unit || "萬";
    $("ownu").textContent = unit; $("ownv").placeholder = unit === "元" ? "自己填，例如 8500" : "自己填，例如 45";
    bg.hidden = false; sh.hidden = false; opts.firstChild.focus();
  }
  function close() {
    bg.hidden = true; sh.hidden = true;
    var b = opener && document.contains(opener) ? opener : cur && document.querySelector('[data-f="' + cur + '"]'); if (b) b.focus();
  }
  function set(v) {
    put(cur, v);
    close(); render();
  }
  var unit = "萬";
  function own() {   // 自填：照抽屜顯示的單位換算（萬 ×10,000；元照打的數字），不猜單位
    var v = parseFloat(String($("ownv").value).replace(/[,，\s萬元]/g, "")); if (!isFinite(v) || v < 0) return;
    set(Math.min(Math.round(unit === "萬" ? v * 10000 : v), 1000000000));
  }
  $("ownok").onclick = own;
  function hint() {   // 自填即時換算：萬欄顯示換算成元；超過上限不讓送出（G3 複驗 R-2）
    var raw = $("ownv").value, v = parseFloat(String(raw).replace(/[,，\s萬元人]/g, "")), h = $("ownh"), ok = /[0-9]/.test(raw) && isFinite(v) && v >= 0;
    h.textContent = ""; h.classList.remove("err");
    if (ok && unit !== "人") {
      var n = Math.round(unit === "萬" ? v * 10000 : v);
      if (n > 1000000000) { h.textContent = "超過上限 10 億元。" + (unit === "萬" ? "單位是萬，照憑單的元請改打 " + (v / 10000).toLocaleString("en-US", { maximumFractionDigits: 4 }) + "。" : "請確認金額。"); h.classList.add("err"); ok = false; }
      else if (unit === "萬" && v >= 10000) { h.textContent = "＝ " + fmt(n) + " 元。單位是萬，照憑單的元請改打 " + (v / 10000).toLocaleString("en-US", { maximumFractionDigits: 4 }) + "。"; h.classList.add("err"); }
      else if (unit === "萬") h.textContent = "＝ " + fmt(n) + " 元";
    }
    $("ownok").disabled = !ok;
  }
  $("ownv").addEventListener("input", hint);
  $("ownv").addEventListener("keydown", function (e) { if (e.key === "Enter" && !$("ownok").disabled) own(); });
  $("x").addEventListener("click", close);
  bg.onclick = close;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sh.hidden) close(); });
  // 抽屜開著時 Tab 只在抽屜內循環（aria-modal）
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || sh.hidden) return;
    var f = [].slice.call(sh.querySelectorAll("button,input")).filter(function (x) { return !x.disabled && x.offsetParent; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && (document.activeElement === z || !sh.contains(document.activeElement))) { e.preventDefault(); a.focus(); }
  });

  function toBuy() { $("buy").scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(function () { $("unlock-key").focus({ preventScroll: true }); }, 500); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var b = t.closest(".blank[data-f]"); if (b) { open(b.getAttribute("data-f"), b); return; }
    var c = t.closest(".chip[data-t]"); if (c) { var f = c.getAttribute("data-t"); put(f, !get(f)); render(); var nc = document.querySelector('[data-t="' + f + '"]'); if (nc) nc.focus(); return; }
    var rm = t.closest("[data-rm]"); if (rm) { removeRel(+rm.getAttribute("data-rm")); return; }
    if (t.closest("[data-lock]")) { toBuy(); return; }
    if (t.closest("#item-clear")) {   // 清掉免費版的列舉合計（各情境一起）
      S.base.hh.item_total = 0; S.ov.forEach(function (o) { delete o["hh.item_total"]; }); render(); return;
    }
        var sc = t.closest("#sc-bar button"); if (sc) { S.sc = +sc.getAttribute("data-sc"); render(); }
  });
  $("add-rel").addEventListener("click", function () {
    if (S.base.persons.length - 2 >= maxRel()) return;
    S.base.persons.push(person()); openMore = {}; render();
    var cards = document.querySelectorAll(".pc"); if (cards.length) cards[cards.length - 1].querySelector(".blank").focus();
  });
  function removeRel(i) {
    S.base.persons.splice(i, 1);
    S.ov = S.ov.map(function (o) {   // 情境的個別修改跟著位移
      var n = {}; Object.keys(o).forEach(function (k) {
        var m = k.match(/^p(\d+)\.(.+)$/); if (!m) { n[k] = o[k]; return; }
        var j = +m[1]; if (j === i) return; n[(j > i ? "p" + (j - 1) : "p" + j) + "." + m[2]] = o[k];
      }); return n;
    });
    openMore = {}; render();
  }
  var barsAll = false;
  $("bars-all").addEventListener("click", function () { barsAll = true; render(); });
  $("sc-reset").addEventListener("click", function () { S.ov[cs()] = {}; render(); });

  // 付費功能：未解鎖點鎖頭列 → 捲到購買卡（一個入口）
  document.querySelectorAll(".lock-row").forEach(function (row) {
    row.setAttribute("role", "button"); row.tabIndex = 0;
    function go() { if (!P2()) toBuy(); }
    row.addEventListener("click", go);
    row.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
  function paidOn() {
    document.querySelectorAll(".paid-body").forEach(function (b) { b.hidden = false; });
    document.querySelectorAll(".lock-row").forEach(function (r) { r.removeAttribute("role"); r.removeAttribute("tabindex"); });
    render();
  }
  document.addEventListener("sumpan-paid", function (e) { if (e.detail === "p2") paidOn(); });

  $("how-btn").addEventListener("click", function () { var t = $("how"); t.hidden = !t.hidden; this.textContent = t.hidden ? "看怎麼算" : "收起"; });
  $("share").addEventListener("click", function () {
    var r = last.r, btn = this, cnt = last.persons.filter(function (p) { return p.inc; }).length;
    var txt = "綜所稅試算（" + last.year + " 年度、" + (get("married") ? "夫妻合併" : "單身") + "、列入 " + cnt + " 人）\n" +
      "在比較的 " + Object.keys(r.results).length + " 種算法中，試算稅額最低的是：" + mname(r.bestKey) + "，應納稅額 " + money(r.best) + " 元" +
      (P2() ? "\n" + $("bal").textContent : "") + "\n試算僅供參考，以財政部系統為準。Sumpan 算盤 https://getsumpan.github.io/income-tax/";
    function ok() { btn.textContent = "已複製"; setTimeout(function () { btn.textContent = "複製結果"; }, 1800); }
    function fallback() { var t = document.createElement("textarea"); t.value = txt; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { /* 不支援 */ } t.remove(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
  });
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(SK); } catch (e) { /* 無 */ }
    S = def(); openMore = {}; render();
  });

  var dock = $("dock");
  dock.addEventListener("click", function () { $("ans").scrollIntoView({ behavior: "smooth", block: "start" }); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { es.forEach(function (e) { dock.hidden = e.isIntersecting; }); }, { threshold: 0.15 }).observe($("ans"));
  // 進階裡有改過的值就先展開（DS-001 6.1）
  if (S.base.year !== 115 || S.base.hh.item_total > 0 || S.base.persons.length > 2) $("more").open = true;
  if (P2()) paidOn(); else render();
})();
