/* Sumpan 股利合併／分開計稅：網頁完整版介面（G1 規格 D-01～D-09）
 * 免費：SumpanDividend.calc（/assets/calc.js）。完整版：解鎖後 window.SumpanPaid.p1（Worker 回傳、CSP 雜湊放行）。
 * 輸入只存在這台裝置（localStorage），不上傳。結論用語：「試算稅額最低」，不寫「最省」。 */
(function () {
  "use strict";
  var SK = "sumpan.wf.dividend";
  var DEF = { div: 600000, w1: 800000, married: false, w2: 0, year: 115, n: 1, n70: 0, kids: 0, interest: 20000, other: 0,
    w3: 0, w4: 0, item: 0, dis: 0, ltc: 0, pre: 0, rent: 0, edu: 0, pays: [], sensX: [] };
  var S = load();
  function load() {
    var s = {}; try { s = JSON.parse(localStorage.getItem(SK) || "{}") || {}; } catch (e) { s = {}; }
    var o = {}; Object.keys(DEF).forEach(function (k) {   // 讀回時檢查型別，壞資料就用預設
      var v = s[k], d = DEF[k];
      o[k] = typeof d === "number" ? (isFinite(+v) && +v >= 0 && v !== null && v !== "" ? Math.round(+v) : d) : typeof d === "boolean" ? (typeof v === "boolean" ? v : d) : d;
    });
    o.pays = Array.isArray(s.pays) ? s.pays.map(Number).filter(function (x) { return isFinite(x) && x > 0; }).slice(0, 200) : [];
    o.sensX = Array.isArray(s.sensX) ? s.sensX.map(Number).filter(function (x) { return isFinite(x) && x >= 0; }) : [];
    if (o.year !== 114 && o.year !== 115) o.year = 115;
    return o;
  }
  function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) { /* 私密瀏覽：只在本次有效 */ } }
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function wan(n) { return n === 0 ? "0" : (n % 10000 === 0 || n >= 100000 ? (n / 10000).toLocaleString("en-US", { maximumFractionDigits: 1 }) + " 萬" : fmt(n) + " 元"); }
  function P() { return window.SumpanPaid && window.SumpanPaid.p1; }

  var M = function (a) { return a.map(function (v) { return [v, wan(v)]; }); };
  var PPL = function (a) { return a.map(function (v) { return [v, v + " 人"]; }); };
  var F = {
    div: { t: "今年股利大概多少？", w: "看 54C 扣繳憑單的股利合計，選最接近的就好", o: M([100000, 300000, 600000, 1000000, 2000000, 5000000]), num: true },
    w1: { t: "你的薪水一年大約多少？", w: "含年終獎金", o: [[0, "沒有薪水"]].concat(M([500000, 800000, 1200000, 2000000])), num: true },
    married: { t: "怎麼申報？", w: "跟配偶一起報就選「夫妻合併」", o: [[false, "單身"], [true, "夫妻合併"]] },
    w2: { t: "配偶薪水一年大約多少？", w: "含年終獎金", o: [[0, "沒有薪水"]].concat(M([500000, 800000, 1200000])), num: true },
    year: { t: "算哪一年的所得？", w: "115 年度＝2026 年的所得，2027 年 5 月申報", o: [[114, "114 年度"], [115, "115 年度"]] },
    n: { t: "全家未滿 70 歲幾人？", w: "本人、配偶、受扶養親屬都算", o: PPL([1, 2, 3, 4, 5, 6]), num: true, cnt: true },
    n70: { t: "全家 70 歲以上幾人？", w: "本人、配偶或受扶養的直系尊親屬", o: PPL([0, 1, 2, 3]), num: true, cnt: true },
    kids: { t: "其中未成年子女幾人？", w: "要同時算在「未滿 70 歲」裡", o: PPL([0, 1, 2, 3]), num: true, cnt: true },
    interest: { t: "全家利息一年多少？", w: "存款利息合計；27 萬以內可全額扣除", o: [[0, "沒有"]].concat(M([20000, 100000, 270000, 500000])), num: true },
    other: { t: "其他所得一年多少？", w: "租金、稿費、執行業務等（不含股利、薪水、利息）", o: [[0, "沒有"]].concat(M([100000, 300000, 600000])), num: true },
    w3: { t: "第 1 位受扶養親屬的薪水？", w: "一年合計", o: [[0, "沒有"]].concat(M([200000, 500000, 800000])), num: true },
    w4: { t: "第 2 位受扶養親屬的薪水？", w: "一年合計", o: [[0, "沒有"]].concat(M([200000, 500000, 800000])), num: true },
    item: { t: "列舉扣除額合計多少？", w: "保險費、醫藥費、捐贈、房貸利息等；比標準扣除額少就自動用標準扣除額", o: [[0, "不列舉"]].concat(M([150000, 300000, 500000])), num: true },
    dis: { t: "身心障礙幾人？", w: "每人可扣 22.7 萬", o: PPL([0, 1, 2, 3]), num: true, cnt: true },
    ltc: { t: "需要長期照顧幾人？", w: "每人 18 萬；稅率 20% 以上或分開計稅時不能用", o: PPL([0, 1, 2, 3]), num: true, cnt: true },
    pre: { t: "6 歲以下幼兒幾人？", w: "第 1 名 15 萬，第 2 名起每人 22.5 萬", o: PPL([0, 1, 2, 3]), num: true, cnt: true },
    rent: { t: "全年房租多少？", w: "上限 18 萬；有自有住宅、稅率 20% 以上或分開計稅時不能用", o: [[0, "沒有"]].concat(M([120000, 180000, 240000])), num: true },
    edu: { t: "大專學費扣除多少？", w: "限子女，每人最多 2.5 萬", o: [[0, "沒有"]].concat(M([25000, 50000, 75000])), num: true, unit: "元" },
    sens: { t: "加一個股利金額", w: "加進下面的表一起比較", o: M([700000, 900000, 1500000, 3500000]), num: true },
    pay: { t: "這筆配息多少？", w: "單筆 2 萬以上要扣 2.11% 二代健保補充保費", o: M([10000, 20000, 50000, 100000]), num: true, unit: "元" }
  };
  var KEEP = { div: 1, item: 1, ltc: 1, rent: 1, pay: 1 };   // 只有會影響怎麼填的才留一句說明
  function label(k) {
    var v = S[k];
    if (k === "married") return v ? "夫妻合併" : "單身";
    if (k === "year") return v + " 年度";
    if (F[k] && F[k].cnt) return v + " 人";
    if (k === "div" && P() && S.pays.length) return "明細合計 " + wan(S.pays.reduce(function (a, b) { return a + b; }, 0));   // 有明細用合計（唯讀）
    return wan(v);
  }

  // 計算輸入：免費版 + 完整版
  function preAmt(c, sb) { return c <= 0 ? 0 : sb.preschool_first + sb.preschool_next * (c - 1); }
  function headsOk() { return !S.married || S.n + S.n70 >= 2; }
  function inputs() {
    var useList = !!P() && S.pays.length > 0;
    var div = useList ? S.pays.reduce(function (a, b) { return a + b; }, 0) : S.div;
    var n = S.n, n70 = S.n70; if (!headsOk()) n = 2 - n70;
    var base = { year: S.year, married: S.married, n: n, n70: n70, kids: S.kids, interest: S.interest, other: S.other, div: div };
    if (!P()) { base.w1 = S.w1; base.w2 = S.married ? S.w2 : 0; return base; }
    var sb = P().params.same_both_years;
    base.w = [S.w1, S.married ? S.w2 : 0, S.w3, S.w4];
    var heads = n + n70, cap = function (c) { return Math.min(c, heads); };   // 身障、長照、幼兒人數不超過申報人數
    base.item = S.item; base.dis = cap(S.dis); base.ltc = cap(S.ltc); base.kid = preAmt(cap(S.pre), sb); base.rent = S.rent; base.edu = S.edu;
    base.capped = S.dis > heads || S.ltc > heads || S.pre > heads;
    return base;
  }
  function run() {
    var inp = inputs(), paid = !!P(), r = paid ? P().calc(inp) : window.SumpanDividend.calc(inp);
    return { inp: inp, r: r, paid: paid };
  }
  var last = null;

  function render() {
    S.w2 = S.married ? S.w2 : 0;
    document.querySelectorAll(".blank[data-f]").forEach(function (b) { b.textContent = label(b.getAttribute("data-f")); });
    $("sp-part").hidden = !S.married;
    $("heads-hint").hidden = headsOk();
    var x = run(), r = x.r, d = r.detail; last = x;
    $("kids-hint").hidden = !(S.kids > d.kidsCounted);
    var A = r.combined, B = r.separate;
    $("k").textContent = "在比較的 2 種方式中，試算稅額最低的是";
    $("best").textContent = r.better === "combined" ? "合併計稅" : r.better === "separate" ? "分開計稅" : "兩種一樣";
    $("sub").innerHTML = r.better === "same" ? "兩種方式的稅額相同" :
      "比" + (r.better === "combined" ? "分開計稅" : "合併計稅") + "少 <b>" + fmt(r.diff) + "</b> 元";
    var mx = Math.max(A, B, 1);
    $("b1").style.width = Math.max(0, A) / mx * 100 + "%"; $("b2").style.width = Math.max(0, B) / mx * 100 + "%";
    $("b1").classList.toggle("w", r.better === "combined"); $("b2").classList.toggle("w", r.better === "separate");
    $("e1").textContent = money(A); $("e2").textContent = money(B);
    // 二代健保（完整版：逐筆）
    var nl = $("nhi-line");
    if (x.paid && S.pays.length) {
      var hit = 0, sum = 0; S.pays.forEach(function (a) { var v = P().nhi(a); sum += v; if (v) hit++; });
      nl.hidden = false; nl.textContent = "配息 " + S.pays.length + " 筆，" + hit + " 筆達 2 萬，補充保費 " + fmt(sum) + " 元。稅額加補充保費：合併計稅 " + net(A + sum) + "、分開計稅 " + net(B + sum) + "。";
    } else nl.hidden = true;
    $("rc-note").textContent = (x.paid && d.ltcRent > 0 ? ("分開計稅不能減長照、房租扣除額" + (d.rcUsed ? "。" : "；這次合併計稅也沒有用到（稅率 20% 以上不適用）。")) : "") +
      (x.paid && x.inp.capped ? "身心障礙、長照、幼兒人數多於申報人數，多的不計。" : "");
    $("add-pay").hidden = S.pays.length >= 200;
    renderPays(); renderHow(x); renderSens(x);
    $("dock").textContent = (r.better === "same" ? "兩種報法稅額相同" : $("best").textContent + "稅額較低，少 " + fmt(r.diff) + " 元") + "　看結果 ›";
    save();
  }
  function net(v) { return v < 0 ? "可退 " + fmt(-v) + " 元" : fmt(v) + " 元"; }
  function money(v) { return v < 0 ? "退 " + fmt(-v) : fmt(v); }

  function renderHow(x) {
    var r = x.r, d = r.detail, rows = [];
    var cNet = x.paid ? d.combined.net : d.combinedNet, cRate = x.paid ? d.combined.rate : d.combinedRate, cTax = x.paid ? d.combined.tax : d.combinedBase;
    var sNet = x.paid ? d.separate.net : d.separateNet, sTax = x.paid ? d.separate.tax : d.separateBase;
    rows.push(["hd", "共同項目", ""]);
    rows.push(["", "免稅額", fmt(d.exemptions)]);
    rows.push(["", x.paid && d.usedItemized ? "列舉扣除額" : "標準扣除額", fmt(x.paid ? d.deduction : d.standard)]);
    rows.push(["", "儲蓄投資特別扣除額", fmt(d.savings)]);
    if (d.bltGap > 0) rows.push(["", "基本生活費差額", fmt(d.bltGap)]);
    rows.push(["hd", "合併計稅", ""]);
    var MN = ["全部合併", "本人薪資分開", "配偶薪資分開"];
    var cA = d.combinedAll || r.combinedAll, sA = d.separateAll || r.separateAll;
    if (S.married && cA) cA.forEach(function (v, i) { rows.push(["", MN[i] + (i === cA.indexOf(Math.min.apply(null, cA)) ? "（採用）" : ""), fmt(v)]); });
    rows.push(["", "所得淨額（含股利）", fmt(cNet)]);
    rows.push(["", "適用稅率", cRate + "%"]);
    rows.push(["", "應納稅額", fmt(cTax)]);
    rows.push(["", "減：股利可抵減稅額（8.5%，上限 8 萬）", "−" + fmt(d.credit)]);
    rows.push(["", "合併計稅結果", money(r.combined)]);
    rows.push(["hd", "分開計稅", ""]);
    if (S.married && sA) sA.forEach(function (v, i) { rows.push(["", MN[i] + (i === sA.indexOf(Math.min.apply(null, sA)) ? "（採用）" : ""), fmt(v)]); });
    rows.push(["", "所得淨額（不含股利）", fmt(sNet)]);
    rows.push(["", "其他所得的稅", fmt(sTax)]);
    rows.push(["", "加：股利單獨 28%", "+" + fmt(x.paid ? d.sepTax : d.separateDivTax)]);
    rows.push(["", "分開計稅結果", money(r.separate)]);
    var tb = $("steps"); tb.innerHTML = "";
    rows.forEach(function (w) { var tr = document.createElement("tr"); if (w[0]) tr.className = w[0];
      var a = document.createElement("td"), b = document.createElement("td"); a.textContent = w[1]; b.textContent = w[2];
      tr.appendChild(a); tr.appendChild(b); tb.appendChild(tr); });
  }
  function renderSens(x) {
    var ol = $("sens"); if (!x.paid) { ol.innerHTML = ""; $("sens-all").hidden = true; return; }
    var p = P(), amts = p.AMOUNTS.concat(S.sensX.filter(function (v) { return p.AMOUNTS.indexOf(v) < 0; })).sort(function (a, b) { return a - b; });
    var list = p.sensitivity(x.inp, amts), prev = null, mx = 1; ol.innerHTML = "";
    list.forEach(function (s) { mx = Math.max(mx, s.combined, s.separate); });
    list.forEach(function (s) {
      var li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("i"), c = document.createElement("em");
      a.textContent = s.div === 941176 ? "約 94 萬" : s.div === 0 ? "0 元" : wan(s.div);
      b.textContent = s.better === "combined" ? "合併較低" : s.better === "separate" ? "分開較低" : "一樣";
      b.className = s.better === "combined" ? "c" : s.better === "separate" ? "s" : "";
      c.textContent = s.better === "same" ? "" : "差 " + fmt(s.diff);
      if (prev && s.better !== "same" && prev !== s.better) li.className = "flip"; if (s.better !== "same") prev = s.better;
      var bar = document.createElement("span"); bar.className = "mb"; bar.title = "合併 " + money(s.combined) + "、分開 " + fmt(s.separate);
      [s.combined, s.separate].forEach(function (v, j) { var q = document.createElement("b"); q.className = j ? "s" : "c"; q.style.width = Math.max(0, v) / mx * 100 + "%"; bar.appendChild(q); });
      var bx = document.createElement("span"); bx.appendChild(b); bx.appendChild(c);
      if (S.sensX.indexOf(s.div) >= 0 && p.AMOUNTS.indexOf(s.div) < 0) a.textContent += "＊";
      li.appendChild(a); li.appendChild(bar); li.appendChild(bx); ol.appendChild(li);
    });
    // 預設只顯示最接近目前股利的 3 列＋「看全部」
    var lis = [].slice.call(ol.children), near = 0;
    list.forEach(function (s, i) { if (Math.abs(s.div - x.inp.div) < Math.abs(list[near].div - x.inp.div)) near = i; });
    var lo = Math.max(0, Math.min(near - 1, lis.length - 3));
    lis.forEach(function (li, i) { li.hidden = !sensAll && (i < lo || i > lo + 2); });
    $("sens-all").hidden = sensAll;
  }
  var sensAll = false;
  $("sens-all").addEventListener("click", function () { sensAll = true; render(); });
  function renderPays() {
    var ul = $("pays"); ul.innerHTML = "";
    if (!P()) return;
    S.pays.forEach(function (a, i) {
      var li = document.createElement("li"), t = document.createElement("div"), v = P().nhi(a), x = document.createElement("button");
      t.innerHTML = "<span>第 " + (i + 1) + " 筆</span> ";
      var eb = document.createElement("button"); eb.type = "button"; eb.className = "blank"; eb.textContent = fmt(a) + " 元"; eb.setAttribute("aria-label", "修改第 " + (i + 1) + " 筆");
      eb.onclick = function () { payIdx = i; open("pay", eb); }; t.appendChild(eb);
      var nh = document.createElement("span"); nh.textContent = v ? "補充保費 " + fmt(v) : "未達 2 萬不扣";
      x.type = "button"; x.className = "x"; x.textContent = "刪除"; x.setAttribute("aria-label", "刪除第 " + (i + 1) + " 筆");
      x.onclick = function () { S.pays.splice(i, 1); render(); };
      li.appendChild(t); li.appendChild(nh); li.appendChild(x); ul.appendChild(li);
    });
  }

  // 底部抽屜
  var cur = null, opener = null, bg = $("bg"), sh = $("sheet"), opts = $("opts");
  function open(k, btn) {
    cur = k; opener = btn; var f = F[k];
    $("sh-t").textContent = f.t; $("sh-w").textContent = KEEP[k] ? f.w : ""; opts.innerHTML = "";
    f.o.slice(0, 4).forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = o[1];
      b.setAttribute("aria-pressed", k !== "pay" && S[k] === o[0] ? "true" : "false");
      b.onclick = function () { set(o[0]); }; opts.appendChild(b);
    });
    $("own").hidden = !f.num; $("ownv").value = ""; $("ownok").disabled = true; $("ownh").textContent = "";
    unit = f.cnt ? "人" : (f.unit || "萬");
    $("ownu").textContent = unit; $("ownv").placeholder = unit === "人" ? "自己填人數" : unit === "元" ? "自己填，例如 8500" : "自己填，例如 45";
    bg.hidden = false; sh.hidden = false; opts.firstChild.focus();
  }
  function close() { bg.hidden = true; sh.hidden = true; if (opener) opener.focus(); }
  function set(v) {
    var ei = cur === "pay" ? payIdx : -1;
    if (cur === "pay") { if (payIdx >= 0) S.pays[payIdx] = v; else S.pays.push(v); payIdx = -1; }
    else if (cur === "sens") { if (S.sensX.indexOf(v) < 0) S.sensX.push(v); sensAll = true; }
    else {
      S[cur] = v;
      if (cur === "married" && v && S.n + S.n70 < 2) S.n = 2 - S.n70;   // 有配偶時至少 2 人
    }
    close(); render();
    if (ei >= 0) { var eb = document.querySelectorAll("#pays .blank")[ei]; if (eb) eb.focus(); }   // 修改後焦點回到那一筆
  }
  document.querySelectorAll(".blank[data-f]").forEach(function (b) { b.addEventListener("click", function () {
    var f = b.getAttribute("data-f");
    if (f === "div" && P() && S.pays.length) { $("pays").scrollIntoView({ behavior: "smooth", block: "center" }); return; }   // 有明細時唯讀：改明細
    open(f, b); }); });
  $("sens-add").addEventListener("click", function () { open("sens", $("sens-add")); });
  var payIdx = -1;   // 修改第幾筆配息（-1＝新增）
  $("add-pay").addEventListener("click", function () { payIdx = -1; open("pay", $("add-pay")); });
  bg.onclick = close;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sh.hidden) close(); });
  var unit = "萬";
  function own() {   // 自填：照抽屜顯示的單位換算（萬 ×10,000；元、人照打的數字），不猜單位
    var v = parseFloat(String($("ownv").value).replace(/[,，\s萬元人]/g, "")); if (!isFinite(v) || v < 0) return;
    var n = unit === "人" ? Math.min(Math.round(v), 20) : Math.min(Math.round(unit === "萬" ? v * 10000 : v), 1000000000);
    set(n);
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
  // 抽屜開著時 Tab 只在抽屜內循環（aria-modal）
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || sh.hidden) return;
    var f = [].slice.call(sh.querySelectorAll("button,input")).filter(function (x) { return !x.disabled && x.offsetParent; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && (document.activeElement === z || !sh.contains(document.activeElement))) { e.preventDefault(); a.focus(); }
  });


  // 付費功能：未解鎖時點鎖頭列 → 捲到購買卡（一個入口）
  document.querySelectorAll(".lock-row").forEach(function (row) {
    row.setAttribute("role", "button"); row.tabIndex = 0;
    function go() { if (P()) return; $("buy").scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(function () { $("unlock-key").focus({ preventScroll: true }); }, 500); }
    row.addEventListener("click", go);
    row.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
  function paidOn() {
    document.querySelectorAll(".paid-body").forEach(function (b) { b.hidden = false; });
    document.querySelectorAll(".lock-row").forEach(function (r) { r.removeAttribute("role"); r.removeAttribute("tabindex"); });
    render();
  }
  document.addEventListener("sumpan-paid", function (e) { if (e.detail === "p1") paidOn(); });
  if (P()) paidOn();

  // 看怎麼算的、複製結果、清除
  $("how-btn").addEventListener("click", function () { var t = $("how"); t.hidden = !t.hidden; this.textContent = t.hidden ? "看怎麼算" : "收起"; });
  $("share").addEventListener("click", function () {
    var r = last.r, btn = this;
    var txt = "股利報稅試算（" + S.year + " 年度）\n" +
      "合併計稅 " + money(r.combined) + " 元、分開計稅 " + money(r.separate) + " 元\n" +
      (r.better === "same" ? "兩種稅額相同" : "試算稅額最低：" + (r.better === "combined" ? "合併計稅" : "分開計稅") + "，少 " + fmt(r.diff) + " 元") +
      "\n試算僅供參考，以財政部系統為準。Sumpan 算盤 https://getsumpan.github.io/dividend-tax/";
    function ok() { btn.textContent = "已複製"; setTimeout(function () { btn.textContent = "複製結果"; }, 1800); }
    function fallback() { var t = document.createElement("textarea"); t.value = txt; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { /* 不支援 */ } t.remove(); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
  });
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(SK); } catch (e) { /* 無 */ }
    S = load(); render();
  });

  // 手機：答案卡不在畫面時顯示底部答案條
  var dock = $("dock");
  dock.addEventListener("click", function () { $("ans").scrollIntoView({ behavior: "smooth", block: "start" }); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { dock.hidden = e.isIntersecting || !sh.hidden; }); }, { threshold: 0.15 }).observe($("ans"));
  }
  // 進階裡有改過的值就先展開（DS-001 6.1）
  if (["year", "n", "n70", "kids", "interest", "other"].some(function (k) { return S[k] !== DEF[k]; })) $("more").open = true;
  render();
})();
