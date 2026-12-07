(function () {
  "use strict";
  var dirty = false, mark = function (e) { if (e.isTrusted && e.target.id !== "clear") dirty = true; };
  ["input", "change", "click"].forEach(function (t) { document.addEventListener(t, mark, true); });
  var C = window.SumpanNHI, F = window.SumpanFmt, $ = function (id) { return document.getElementById(id); };
  var KEY = "sumpan-nhi-v2", list = $("items");
  var LABEL = { dividend: "股利", bonus: "公司獎金", parttime: "兼職薪資", pro: "執行業務／稿費", interest: "利息", rent: "租金" };
  function radio(name) { var x = document.querySelector('input[name="' + name + '"]:checked'); return x ? x.value : ""; }
  function addItem(t, amt, org) {
    var li = document.createElement("li");
    var opts = C.TYPES.map(function (k) { return '<option value="' + k + '"' + (k === t ? " selected" : "") + ">" + LABEL[k] + "</option>"; }).join("");
    li.innerHTML = '<select aria-label="類別">' + opts + '</select><input type="text" inputmode="numeric" aria-label="金額" placeholder="金額" value="' +
      (amt ? F.num(amt) : "") + '"><button type="button" class="del" aria-label="刪除這筆">×</button>' +
      '<label class="org"><input type="checkbox"' + (org ? " checked" : "") + '> 付租金的是公司、機關或團體</label>';
    list.appendChild(li); sync(li); return li;
  }
  function sync(li) { li.querySelector(".org").hidden = li.querySelector("select").value !== "rent"; }
  list.addEventListener("change", function (e) { if (e.target.tagName === "SELECT") sync(e.target.closest("li")); });
  list.addEventListener("click", function (e) { if (e.target.classList.contains("del")) { e.target.closest("li").remove(); run(); } });
  $("adds").addEventListener("click", function (e) {
    var t = e.target.dataset.t; if (!t) return;
    addItem(t, 0, false).querySelector("input[type=text]").focus(); run();
  });
  var WORDS = [[/年終|獎金|紅利|三節|績效/, "bonus"], [/兼職|打工|鐘點/, "parttime"], [/執行業務|稿費|演講|講演|接案|9A|9B/i, "pro"],
               [/股利|配息|股息|除息|54C/i, "dividend"], [/利息|定存|5A/i, "interest"], [/租金|房租/, "rent"]];
  $("paste-go").addEventListener("click", function () {
    var n = 0;
    $("paste").value.split(/\n/).forEach(function (line) {
      var m = line.replace(/，/g, ",").replace(/\d{2,4}\s*[\/\-.年]\s*\d{1,2}(\s*[\/\-.月]\s*\d{1,2}\s*日?)?/g, " ").match(/(\d[\d,]*)(\.\d+)?/g); if (!m) return;
      var t = null; WORDS.forEach(function (w) { if (!t && w[0].test(line)) t = w[1]; }); if (!t) return;
      var amt = F.parse(m[m.length - 1]); if (!amt) return;   // 取行內最後一個數字（代號、日期在前，金額在後）
      addItem(t, amt, /公司|機關|團體|學校/.test(line)); n++;
    });
    $("paste-msg").textContent = n ? "加入 " + n + " 筆" : "沒有辨識到，請一行寫一筆，例如「股利 25000」";
    if (n) $("paste").value = ""; run();
  });
  function read() {
    return {
      year: radio("year"), status: radio("status"), midlow: $("midlow").checked, insured: F.parse($("insured").value), priorBonus: F.parse($("prior").value),
      items: [].map.call(list.children, function (li) {
        return { type: li.querySelector("select").value, amount: F.parse(li.querySelector("input[type=text]").value), payerOrg: li.querySelector(".org input").checked };
      })
    };
  }
  var last = null, wz = null;
  function wlabel(r) {
    var b = r.rows.some(function (x) { return x.wage && x.type === "bonus"; }), p = r.rows.some(function (x) { return x.wage && x.type === "parttime"; });
    return b && p ? "獎金與兼職" : b ? "年終獎金" : "兼職薪資";
  }
  function hasBonus(inp) { return inp.items.some(function (x) { return x.type === "bonus"; }); }
  function needInsured(inp) { return inp.status === "employee" && !inp.insured && hasBonus(inp); }
  function run() {
    var inp = read(), r = C.calc(inp); last = { inp: inp, r: r };
    if (dirty) { inp.savedIn = new Date().getFullYear(); F.store(KEY, inp); }   // 使用者動過才存，清除後不再寫回預設值
    $("res-year").textContent = "試算結果：" + r.year + " 年入帳";
    $("total").textContent = F.money(r.total);
    $("total").dataset.empty = inp.items.some(function (x) { return x.amount > 0; }) ? "" : "1";   // 還沒填金額
    var hit = r.rows.filter(function (x) { return x.premium > 0; }).length;
    $("sum").textContent = r.rows.length ? "列了 " + r.rows.length + " 筆，其中 " + hit + " 筆會被扣補充保費。" : "把今年的股利、獎金、兼職或租金加進清單。";
    // 列了公司獎金卻沒填投保金額：不顯示會誤導的合計，請人填清單下方的欄位
    if (needInsured(inp)) { $("total").textContent = "—"; $("sum").textContent = "列了公司獎金，請在清單下方填「健保月投保金額」才算得出來。"; }
    if (wz) wz.refresh();
    var pay = r.pay, wages = r.rows.filter(function (x) { return x.wage; }), anyBonus = wages.some(function (x) { return x.type === "bonus"; });
    var anyPart = wages.some(function (x) { return x.type === "parttime"; }), wl = wlabel(r), box = $("pay");   // 嵌入版等沒有實拿框的頁面只改摘要
    if (box) { box.hidden = !wages.length || !pay.gross; $("pay-h").textContent = wl + "實拿"; }
    if (pay.unknown) { if (box) { $("pay-net").textContent = "—"; $("pay-sum").textContent = "填「健保月投保金額」後才算得出補充保費與實拿。"; } }
    else {
      if (pay.gross) $("sum").textContent = wl + "實拿" + (pay.odd ? "約 " : " ") + F.money(pay.net) + "（" + hit + " 筆被扣補充保費）";
      if (box) $("pay-net").textContent = (pay.odd ? "約 " : "") + F.money(pay.net);
    }
    if (box && !pay.unknown) {
      $("pay-sum").textContent = (anyBonus && anyPart ? "獎金與兼職薪資" : anyBonus ? "獎金" : "兼職薪資") + " " + F.num(pay.gross) + " 元，預扣所得稅 " + F.num(pay.withheld) + " 元、補充保費 " + F.num(pay.premium) + " 元。5% 是預扣，不是最終稅額，隔年 5 月報稅多退少補；入帳年份 " + r.year + " 年（進階可改）" +
        (r.whProvisional ? "；" + r.year + " 年起扣標準財政部還沒公告，暫用 " + F.num(r.wh) + " 元" : "") + "。";
    }
    $("rows").innerHTML = r.rows.map(function (x) {
      if (x.wage) x = Object.assign({}, x, { why: x.why + "；" + x.taxWhy + (x.withheld ? " " + x.withheld + " 元" : "") });
      return "<tr><td>" + x.name + "<small>" + x.why.replace(/(\d{4,})/g, function (d) { return F.num(+d); }) + "</small></td><td class=n>" + F.num(x.amount) +
        "</td><td class=n>" + F.num(x.premium) + "</td></tr>";
    }).join("");
  }
  $("copy").addEventListener("click", function () {
    if (!last) return;
    var nf = function (s) { return s.replace(/(\d{4,})/g, function (d) { return F.num(+d); }); };
    var lines = last.r.rows.map(function (x, k) { return (k + 1) + ". " + x.name + " " + F.num(x.amount) + " 元 → 補充保費 " + F.num(x.premium) + " 元" + (x.wage ? "、預扣所得稅 " + F.num(x.withheld) + " 元" : "") + "（" + nf(x.why) + "）"; });
    var text = "我用 Sumpan 算盤的試算工具算了 " + last.r.year + " 年的二代健保補充保費（費率 2.11%），結果如下：\n" + lines.join("\n") +
      "\n合計 " + F.num(last.r.total) + " 元。\n" + (last.r.pay.gross && !last.r.pay.unknown ? wlabel(last.r) + "合計 " + F.num(last.r.pay.gross) + " 元，預扣所得稅 5% 共 " + F.num(last.r.pay.withheld) + " 元（起扣標準 " + F.num(last.r.wh) + " 元" + (last.r.whProvisional ? "，暫用" : "") + "），實拿" + (last.r.pay.odd ? "約 " : " ") + F.num(last.r.pay.net) + " 元。\n" : "") + "請解釋這個計算過程，以及每一筆適用的健保署規則與薪資所得扣繳規定。請不要提供投資買賣建議。";
    F.copy(text, $("copy-msg"));
  });
  var saved = F.store(KEY);
  if (saved && saved.items) {
    $("midlow").checked = !!saved.midlow;
    var st = document.querySelector('input[name="status"][value="' + String(saved.status).replace(/[^a-z]/g, "") + '"]'); if (st) st.checked = true;
    // 年份：只有存檔當年才還原；跨年回訪（或舊存檔沒有 savedIn）改用今年的預設，避免用去年的門檻算
    var nowY = new Date().getFullYear(), yv = saved.savedIn === nowY ? String(saved.year) : (nowY >= 2027 ? "2027" : "2026");
    var yx = document.querySelector('input[name="year"][value="' + (yv === "2027" ? "2027" : "2026") + '"]'); if (yx) yx.checked = true;
    $("insured").value = saved.insured ? F.num(saved.insured) : ""; $("prior").value = F.num(saved.priorBonus || 0);
    saved.items.forEach(function (it) { addItem(it.type, it.amount, it.payerOrg); });
  } else {
    addItem("dividend", 0, false);
    if (new Date().getFullYear() >= 2027) { var y27 = document.querySelector('input[name="year"][value="2027"]'); if (y27) y27.checked = true; }   // 跨年後預設 2027
  }
  wz = window.SumpanWizard({ skip: function (q) { var st = radio("status"); return (q === "bonus" && (st !== "employee" || !hasBonus(read()))) || (q === "midlow" && (st === "low" || st === "none")); }, change: run });
  run();
  $("clear").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    location.reload();   // 回到預設值，畫面與儲存都清空
  });
})();
