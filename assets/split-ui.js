/* 分帳結算頁面。使用者輸入一律用 textContent / value 放進頁面，不用 innerHTML。 */
(function () {
  "use strict";
  var S = window.SumpanSplit, $ = function (id) { return document.getElementById(id); };
  var KEY = "sumpan-split-v1", CURS = Object.keys(S.CUR_NAME);
  function fresh() { return { members: [], me: "", base: "TWD", mode: "equal", weights: {}, rates: {}, items: [] }; }
  var st = load(), noSave = false;

  // 讀回存檔時逐欄檢查型別，壞掉的欄位用預設值，避免頁面出錯。
  function load() {
    var d = fresh(), v;
    try { v = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { v = null; }
    if (!v || typeof v !== "object") return d;
    if (Array.isArray(v.members)) d.members = v.members.filter(function (m) { return typeof m === "string" && m; }).map(cleanName).slice(0, 30);
    if (typeof v.me === "string" && d.members.indexOf(v.me) >= 0) d.me = v.me;
    if (v.mode === "weight") d.mode = "weight";
    if (v.weights && typeof v.weights === "object") d.members.forEach(function (m) { var x = Number(v.weights[m]); if (v.weights[m] != null && isFinite(x) && x >= 0) d.weights[m] = x; });
    if (v.rates && typeof v.rates === "object") CURS.forEach(function (c) { var x = Number(v.rates[c]); if (x > 0) d.rates[c] = x; });
    if (Array.isArray(v.items)) d.items = v.items.filter(function (it) { return it && typeof it === "object" && d.members.indexOf(it.payer) >= 0; }).map(function (it) {
      return { desc: String(it.desc || "").slice(0, 30), payer: it.payer, amount: Number(it.amount) > 0 ? Number(it.amount) : 0,
               currency: CURS.indexOf(it.currency) >= 0 ? it.currency : "TWD",
               among: Array.isArray(it.among) ? it.among.filter(function (n) { return d.members.indexOf(n) >= 0; }) : null };
    }).map(function (it) { if (it.among && !it.among.length) it.among = null; return it; });
    return d;
  }
  function save() { if (noSave) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 無痕模式等情況存不了，不影響計算 */ } }
  function moneyExact(v) { return Math.abs(v - Math.round(v)) > 0.004 ? "NT$" + Number(v).toLocaleString("zh-TW", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : money(v); }
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) for (var k in props) { if (k === "text") e.textContent = props[k]; else if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function cleanName(s) { var n = String(s).replace(/[\u0000-\u001f<>"'`\\()、,，:：\/]/g, "").trim().slice(0, 12); return /^(__proto__|constructor|prototype|hasOwnProperty|toString|valueOf)$/i.test(n) ? "" : n; }
  function num(s) { return window.SumpanNum.parse(s); }
  function money(v, cur) { cur = cur || st.base; var d = (cur === "TWD" || cur === "JPY" || cur === "KRW" || cur === "VND") ? 0 : 2;
    return (cur === "TWD" ? "NT$" : S.CUR_NAME[cur] + " ") + Number(v).toLocaleString("zh-TW", { minimumFractionDigits: 0, maximumFractionDigits: d }); }
  function addMember(n) { n = cleanName(n); if (n && st.members.indexOf(n) < 0 && st.members.length < 30) st.members.push(n); return n; }

  /* ---- 成員 ---- */
  function drawMembers() {
    var box = $("members"); box.textContent = "";
    st.members.forEach(function (m) {
      var x = el("button", { type: "button", className: "del", text: "×", "aria-label": "移除 " + m });
      x.addEventListener("click", function () {
        if (st.items.some(function (it) { return it.payer === m; }) && !window.confirm(m + " 有付過錢的帳目，移除後那幾筆也會一起刪掉。確定嗎？")) return;
        st.members.splice(st.members.indexOf(m), 1); delete st.weights[m];
        st.items = st.items.filter(function (it) { return it.payer !== m; });
        st.items.forEach(function (it) { if (it.among) { it.among = it.among.filter(function (n) { return n !== m; }); if (!it.among.length) it.among = null; } });
        if (st.me === m) st.me = ""; all();
      });
      var w = null;
      if (st.mode === "weight") {
        w = el("input", { type: "text", inputMode: "decimal", className: "w", value: st.weights[m] != null ? st.weights[m] : 1, "aria-label": m + " 的分攤比例" });
        w.addEventListener("input", function () { st.weights[m] = num(w.value); calc(); });
      }
      box.appendChild(el("li", null, [el("span", { text: m }), w, x]));
    });
    var me = $("me"); me.textContent = ""; me.appendChild(new Option("（還沒選）", ""));
    st.members.forEach(function (m) { me.appendChild(new Option(m, m, false, m === st.me)); });
    $("mode-weight").checked = st.mode === "weight"; $("mode-equal").checked = st.mode !== "weight";
    $("weight-hint").hidden = st.mode !== "weight";
    if (st.mode === "weight") $("mem-adv").open = true;   // 依比例分時讓人看得到比例
  }
  $("add-member").addEventListener("submit", function (e) {
    e.preventDefault();
    var names = $("new-member").value.split(/[、,，\s]+/).filter(Boolean);
    names.forEach(addMember);
    if (wantMe && !st.me && names.length && st.members.indexOf(cleanName(names[0])) >= 0) { st.me = cleanName(names[0]); wantMe = false; }
    $("new-member").value = ""; all();
  });
  $("me").addEventListener("change", function () { st.me = this.value; save(); });
  [$("mode-equal"), $("mode-weight")].forEach(function (r) { r.addEventListener("change", function () { st.mode = this.value; all(); }); });

  var wantMe = false;   // 提示「先加入你的名字」後，加入的第一個名字自動選為「我」
  /* ---- 貼上文字 ---- */
  // 貼上文字 → 先列出讀到的內容給使用者確認，按「加入」才寫進帳目（不會默默加進錯的帳）。
  // 讀到的帳目預覽：按鈕寫出要加入幾筆、幾筆待確認；沒勾的留在清單標黃，不會默默消失
  function preview(items, added, skipped, noMembers) {
    var box = el("div", { className: "pv" }), boxes = [];
    function label() {
      var on = boxes.filter(function (b) { return b.checked; }).length, off = boxes.length - on;
      go.textContent = on ? "加入 " + on + " 筆" + (off ? "（另有 " + off + " 筆待確認）" : "") : "勾選後加入";
      go.disabled = !on;
    }
    box.appendChild(el("p", { text: "讀到 " + items.length + " 筆，請確認後再加入：" }));
    var ul = el("ul", { className: "preview" });
    items.forEach(function (it) {
      var cb = el("input", { type: "checkbox", checked: !it.presumed && (noMembers || !it.newNames.length) });
      boxes.push(cb); cb.addEventListener("change", function () { li.classList.toggle("pending", !cb.checked); label(); });
      var who = it.among ? it.among.join("、") + " 分" : "全部人分";
      var li = el("li", { className: cb.checked ? "" : "pending" }, [el("label", null, [cb,
        el("span", { text: " " + it.payer + " 付 " + money(it.amount, it.currency) + "（" + it.desc + "），" + who }),
        el("small", { text: (it.presumed ? "沒寫清楚誰付，先當作「" + it.payer + "」付的，確認後再勾選。" : it.newNames.length ? (cb.checked ? "會新增成員「" + it.payer + "」，不是人名請取消勾選。" : "「" + it.payer + "」不在成員名單，確定是人名再勾選。") : "") + "原文：" + it.text })])]);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (added.length) box.appendChild(el("p", { text: "會新加入成員：" + added.join("、") + "。名字打錯的話，取消勾選，或加入後在「進階」移除。" }));
    var go = el("button", { type: "button", className: "btn" });
    go.addEventListener("click", function () {
      var n = 0, rest = [];
      items.forEach(function (it, k) {
        if (!boxes[k].checked) { rest.push(it); return; }
        [it.payer].concat(it.among || []).forEach(addMember);
        st.items.push({ desc: it.desc, payer: cleanName(it.payer), amount: it.amount, currency: it.currency, among: it.among ? it.among.map(cleanName) : null }); n++;
      });
      var done = el("p", { text: "已加入 " + n + " 筆。" + (rest.length ? "還有 " + rest.length + " 筆待確認，留在下面：確認後勾選加入，不要的可以不理。" : "") });
      var restNames = added.filter(function (m) { return st.members.indexOf(m) < 0; });
      var next = rest.length ? preview(rest, restNames, skipped) : null;
      box.replaceWith(done); if (next) done.insertAdjacentElement("afterend", next);
      // 文字框只留還沒加入的原文（待確認＋沒讀進來的行），再按一次解析也不會重複入帳
      $("paste").value = rest.map(function (it) { return it.raw || it.text; }).concat((skipped || []).map(function (x) { return x.raw || x.text; })).join("\n");
      all();
    });
    box.appendChild(go); label();
    return box;
  }
  $("parse").addEventListener("click", function () {
    noSave = false;
    var noMembers = st.members.length < 2, r = S.parseText($("paste").value, st.members, st.me, st.base), msg = $("parse-msg");
    msg.textContent = "";
    r.items = r.items.filter(function (it) {
      if (cleanName(it.payer)) return true;
      r.skipped.push({ line: it.line, text: it.text, raw: it.raw, reason: "付款人名字不能用，請改名" }); return false;
    });
    if (st.members.length + r.added.length > 30) { msg.textContent = "成員最多 30 位，請先移除用不到的名字。"; return; }
    if (r.items.length) msg.appendChild(preview(r.items, r.added, r.skipped, noMembers));
    if (r.skipped.length) {
      msg.appendChild(el("p", { text: "有 " + r.skipped.length + " 行沒讀進來：" }));
      var ul2 = el("ul");
      r.skipped.slice(0, 20).forEach(function (x) { ul2.appendChild(el("li", { text: "第 " + x.line + " 行「" + x.text + "」：" + x.reason })); });
      msg.appendChild(ul2);
      // 有「我」是誰看不出來的行：打開「進階」，讓人直接選「對話裡的我是誰」
      if (r.skipped.some(function (x) { return /「我」是誰/.test(x.reason); }) && $("mem-adv")) {
        $("mem-adv").open = true;
        var noOne = !st.members.length; wantMe = noOne;
        msg.appendChild(el("p", { text: noOne ? "先在下方「進階」加入你的名字，再選「對話裡的我是誰」，然後再按一次「讀取帳目」。" : "在下方「進階」選「對話裡的我是誰」，然後再按一次「讀取帳目」。" }));
        (noOne ? $("new-member") : $("me")).focus({ preventScroll: false });
      }
    }
    if (!r.items.length && !r.skipped.length) msg.textContent = "沒有貼上文字。";
  });

  /* ---- 帳目 ---- */
  function drawItems() {
    var body = $("items"); body.textContent = "";
    if (!st.items.length) { body.appendChild(el("tr", null, [el("td", { colSpan: 5, className: "note", text: "還沒有帳目。貼上對話按「讀取帳目」，或按「＋新增一筆」。" })])); }
    st.items.forEach(function (it, i) {
      var d = el("input", { type: "text", value: it.desc, maxLength: 30, "aria-label": "第 " + (i + 1) + " 筆說明" });
      d.addEventListener("input", function () { it.desc = d.value; save(); });
      var p = el("select", { className: "pill-select", "aria-label": "第 " + (i + 1) + " 筆誰付的" });
      st.members.forEach(function (m) { p.appendChild(new Option(m, m, false, m === it.payer)); });
      p.addEventListener("change", function () { it.payer = p.value; calc(); });
      var a = el("input", { type: "text", inputMode: "decimal", value: it.amount ? String(it.amount) : "", className: "amt", "aria-label": "第 " + (i + 1) + " 筆金額" });
      a.addEventListener("input", function () { it.amount = num(a.value); calc(); });
      var c = el("select", { className: "pill-select", "aria-label": "第 " + (i + 1) + " 筆幣別" });
      CURS.forEach(function (k) { c.appendChild(new Option(S.CUR_NAME[k], k, false, k === it.currency)); });
      c.addEventListener("change", function () { it.currency = c.value; drawRates(); calc(); });
      // 幣別預設收起：是基準幣別時只顯示小按鈕「換幣別」，按了才出現選單（品管 M11）
      var cbtn = null;
      if (it.currency === st.base) {
        c.hidden = true;
        cbtn = el("button", { type: "button", className: "cur-btn", text: S.CUR_NAME[st.base] + "・換幣別", "aria-label": "第 " + (i + 1) + " 筆換幣別" });
        cbtn.addEventListener("click", function () { cbtn.hidden = true; c.hidden = false; c.focus(); });
      }
      var who = el("details", { className: "among" }, [el("summary", { text: it.among ? it.among.join("、") : "全部人" })]);
      st.members.forEach(function (m) {
        var cb = el("input", { type: "checkbox", checked: !it.among || it.among.indexOf(m) >= 0 });
        cb.addEventListener("change", function () {
          var sel = [].slice.call(who.querySelectorAll("input")).map(function (x, k) { return x.checked ? st.members[k] : null; }).filter(Boolean);
          it.among = sel.length === st.members.length || !sel.length ? null : sel;
          who.querySelector("summary").textContent = it.among ? it.among.join("、") : "全部人"; calc();
        });
        who.appendChild(el("label", null, [cb, document.createTextNode(" " + m)]));
      });
      var x = el("button", { type: "button", className: "del", text: "×", "aria-label": "刪除第 " + (i + 1) + " 筆" });
      x.addEventListener("click", function () { st.items.splice(i, 1); all(); });
      body.appendChild(el("tr", null, [el("td", null, [d]), el("td", { className: "payer" }, [el("span", { className: "lbl", text: "誰付" }), p]), el("td", { className: "amtcell" }, [a, cbtn, c]), el("td", null, [who]), el("td", null, [x])]));
    });
  }
  $("add-item").addEventListener("click", function () {
    if (!st.members.length) { $("mem-adv").open = true; $("new-member").focus(); $("member-msg").textContent = "先加入至少兩位成員。"; return; }
    st.items.push({ desc: "", payer: st.me || st.members[0], amount: 0, currency: st.base, among: null }); all();
    var rows = $("items").querySelectorAll("tr"); var f = rows[rows.length - 1].querySelector("input"); if (f) f.focus();
  });

  /* ---- 匯率 ---- */
  function drawRates() {
    var box = $("rates"); box.textContent = "";
    var used = st.items.map(function (it) { return it.currency; }).filter(function (c, i, a) { return c !== st.base && a.indexOf(c) === i; });
    $("rates-sec").hidden = !used.length;
    used.forEach(function (c) {
      var inp = el("input", { type: "text", inputMode: "decimal", value: st.rates[c] || "", placeholder: c === "JPY" ? "例如 0.21" : c === "KRW" ? "例如 0.023" : "", "aria-label": "1 " + S.CUR_NAME[c] + " 等於多少台幣" });
      inp.addEventListener("input", function () { st.rates[c] = num(inp.value); calc(); });
      box.appendChild(el("div", { className: "f" }, [el("label", { text: "1 " + S.CUR_NAME[c] + " ＝ 多少台幣" }), inp]));
    });
  }

  /* ---- 結果 ---- */
  var last = null;
  function calc() {
    save();
    var r = S.settle({ members: st.members, base: st.base, rates: st.rates, mode: st.mode, weights: st.weights, items: st.items });
    last = r;
    $("total").textContent = money(r.totalBase);
    $("total").dataset.empty = st.items.length ? "" : "1";   // 還沒有帳目
    var sum = $("sum");
    if (!st.items.length && st.members.length < 2) sum.textContent = "貼上對話，按「讀取帳目」，這裡就會算出誰該轉給誰。";
    else if (st.members.length < 2) { sum.textContent = "先在「進階」加入至少兩位成員。"; $("mem-adv").open = true; }
    else if (!r.ok) sum.textContent = "還差匯率：" + r.missing.map(function (c) { return S.CUR_NAME[c]; }).join("、") + "。填好才算得出結果。";
    else if (!r.transfers.length) sum.textContent = st.items.length ? "大家剛好打平，不用轉帳。" : "加入帳目後，這裡會算出誰該轉給誰。";
    else sum.textContent = "共 " + st.items.length + " 筆，只要轉 " + r.transfers.length + " 次就能結清。";
    var tl = $("transfers"); tl.textContent = "";
    if (r.ok) r.transfers.forEach(function (t) {
      tl.appendChild(el("li", null, [el("b", { text: t.from }), document.createTextNode(" 轉給 "), el("b", { text: t.to }), el("span", { className: "n", text: money(S.roundYuan(t.amount)) })]));
    });
    var body = $("per"); body.textContent = "";
    if (r.ok) st.members.forEach(function (m) {
      var n = r.net[m];
      body.appendChild(el("tr", null, [el("td", { text: m }), el("td", { className: "n", text: money(r.paid[m]) }), el("td", { className: "n", text: moneyExact(r.owed[m]) }),
        el("td", { className: "n", text: n > 0.004 ? "應收 " + moneyExact(n) : n < -0.004 ? "應付 " + moneyExact(-n) : "打平" })]));
    });
  }
  function shareText() {
    if (!last || !last.ok) return "";
    var t = ["【分帳結算】共 " + st.items.length + " 筆，總計 " + money(last.totalBase)];
    if (st.mode === "weight") t.push("依比例分攤：" + st.members.map(function (m) { return m + " " + (st.weights[m] != null ? st.weights[m] : 1); }).join("、"));
    st.members.forEach(function (m) { t.push(m + "：付了 " + moneyExact(last.paid[m]) + "，應分攤 " + moneyExact(last.owed[m])); });
    t.push(""); t.push(last.transfers.length ? "轉帳：" : "大家打平，不用轉帳。");
    last.transfers.forEach(function (x) { t.push(x.from + " → " + x.to + "  " + money(S.roundYuan(x.amount))); });
    var foreign = Object.keys(st.rates).filter(function (c) { return st.items.some(function (it) { return it.currency === c; }); });
    if (foreign.length) t.push("匯率：" + foreign.map(function (c) { return "1 " + S.CUR_NAME[c] + "＝" + st.rates[c] + " 台幣"; }).join("、"));
    t.push(""); t.push("明細："); st.items.forEach(function (it) { t.push("・" + (it.desc || "支出") + " " + money(it.amount, it.currency) + "（" + it.payer + " 付" + (it.among ? "，" + it.among.join("、") + " 分" : "") + "）"); });
    t.push(""); t.push("用 Sumpan 算盤分帳結算算的 https://getsumpan.github.io/split/");
    return t.join("\n");
  }
  $("copy").addEventListener("click", function () {
    var t = shareText(), msg = $("copy-msg");
    if (!t) { msg.textContent = "還沒有可以分享的結果。"; return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = "已複製，到 LINE 群組貼上就好。"; }, function () { $("share-text").hidden = false; $("share-text").value = t; msg.textContent = "瀏覽器不允許自動複製，請從下面框框手動複製。"; });
    else { $("share-text").hidden = false; $("share-text").value = t; msg.textContent = "請從下面框框手動複製。"; }
  });
  // 傳到 LINE：用 LINE 官方分享網址開啟分享畫面（不需要官方帳號）。只有使用者按下時才把結算文字交給 LINE。
  $("line").addEventListener("click", function () {
    var t = shareText(), msg = $("copy-msg");
    if (!t) { msg.textContent = "還沒有可以分享的結果。"; return; }
    var LIMIT = 6000;   // 編碼後的網址長度上限，太長 LINE 可能開不起來
    if (encodeURIComponent(t).length > LIMIT) t = t.split("\n明細：")[0] + "\n（明細太長，請另外複製）\nhttps://getsumpan.github.io/split/";
    if (encodeURIComponent(t).length > LIMIT) { msg.textContent = "結算內容太長，請改用「複製結算文字」貼到 LINE。"; return; }
    window.open("https://line.me/R/share?text=" + encodeURIComponent(t), "_blank", "noopener");
  });
  $("img").addEventListener("click", function () {
    if (!last || !last.ok || !st.items.length) { $("copy-msg").textContent = "還沒有可以分享的結果。"; return; }
    // 圖卡配色依品牌規範：米白底、墨綠標題列、墨黑內文
    var lines = [["", 40], ["共 " + st.items.length + " 筆，總計 " + money(last.totalBase), 24, "#5E655F"], ["", 12]];
    if (last.transfers.length) last.transfers.forEach(function (x) { lines.push([x.from + " → " + x.to + "　" + money(S.roundYuan(x.amount)), 30, "#1F4D3A", true]); });
    else lines.push(["大家打平，不用轉帳", 30, "#1F4D3A", true]);
    lines.push(["", 12]);
    st.members.forEach(function (m) { lines.push([m + "　付了 " + moneyExact(last.paid[m]) + "　應分攤 " + moneyExact(last.owed[m]), 22, "#1B1F1D"]); });
    lines.push(["", 16]); lines.push(["Sumpan 算盤｜getsumpan.github.io/split/", 20, "#5E655F"]);
    var W = 900, H = 80 + lines.reduce(function (a, l) { return a + l[1] * 1.7; }, 0), cv = el("canvas"), g = cv.getContext("2d");
    cv.width = W; cv.height = Math.ceil(H);
    g.fillStyle = "#F6F1E7"; g.fillRect(0, 0, W, cv.height); g.fillStyle = "#1F4D3A"; g.fillRect(0, 0, W, 96);
    g.font = '900 36px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillStyle = "#FBF8F2"; g.fillText("分帳結算", 48, 62);
    var y = 50;
    lines.forEach(function (l) {
      y += l[1] * 1.7; if (!l[0]) return;
      g.font = (l[3] ? "700 " : "400 ") + l[1] + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
      g.fillStyle = l[2]; g.fillText(l[0], 48, y - l[1] * 0.5, W - 96);
    });
    cv.toBlob(function (b) {
      var a = el("a", { href: URL.createObjectURL(b), download: "分帳結算.png" }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      $("copy-msg").textContent = "已下載結算圖，可以直接傳到 LINE 群組。";
    }, "image/png");
  });

  /* ---- 範本與清除 ---- */
  $("tpl-trip").addEventListener("click", function () {
    if (st.items.length && !window.confirm("載入範例會取代目前的帳目，確定嗎？")) return;
    st = { members: ["小明", "小美", "阿華"], me: "小明", base: "TWD", mode: "equal", weights: {}, rates: { JPY: 0.21 }, items: [] };
    $("paste").value = "小明付 機場巴士 3600 日幣\n小美: 我付了晚餐 燒肉 18000円\n阿華先墊 門票 4500 日幣 (小美、阿華)\n小明付 計程車 2400 台幣"; all();
    $("parse-msg").textContent = ""; $("paste").focus();
  });
  $("tpl-care").addEventListener("click", function () {
    if (st.items.length && !window.confirm("載入範例會取代目前的帳目，確定嗎？")) return;
    st = { members: ["大哥", "二姊", "小弟"], me: "", base: "TWD", mode: "weight", weights: { "大哥": 4, "二姊": 3, "小弟": 3 }, rates: {}, items: [] };
    $("paste").value = "大哥付 看護薪資 20000\n二姊付 長照自付額 2862\n小弟付 醫藥費 1800\n二姊付 尿布與營養品 3200"; all();
    $("parse-msg").textContent = ""; $("paste").focus();
  });
  $("next-month").addEventListener("click", function () {
    if (!window.confirm("清空帳目、保留成員與比例，開始記下一期？記得先複製這期結果。")) return;
    st.items = []; $("parse-msg").textContent = ""; all();
  });
  $("clear").addEventListener("click", function () {
    if (!window.confirm("清除這台裝置上的所有分帳資料？")) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    st = fresh(); noSave = true; $("parse-msg").textContent = ""; all(); $("copy-msg").textContent = "已清除這台裝置上的分帳資料。";
  });

  document.addEventListener("input", function () { noSave = false; }, true);
  document.addEventListener("click", function (e) { if (e.target.id !== "clear") noSave = false; }, true);
  function all() { $("member-msg").textContent = ""; drawMembers(); drawItems(); drawRates(); calc(); }
  all();
})();
