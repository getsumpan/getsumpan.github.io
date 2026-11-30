/* 質感元件：分段選擇器滑塊、步進器、金額滑桿。只做漸進增強，原本的輸入框照常可用。 */
(function () {
  "use strict";
  var fmt = function (n) { return Math.round(n).toLocaleString("zh-TW"); };
  var parse = window.SumpanNum ? window.SumpanNum.parse : function (s) { var v = Number(String(s).replace(/[,，\s元]/g, "")); return isFinite(v) && v > 0 ? v : 0; };
  var fire = function (el) { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  var short = function (n) { return n >= 10000 ? (n / 10000).toLocaleString("zh-TW") + " 萬" : fmt(n); };

  var places = [];
  // 分段選擇器：加一塊會滑動的白色底塊
  [].forEach.call(document.querySelectorAll(".seg"), function (seg) {
    var labels = seg.querySelectorAll("label"); if (!labels.length) return;
    var t = document.createElement("i"); t.className = "thumb"; t.setAttribute("aria-hidden", "true");
    seg.appendChild(t); seg.classList.add("js");
    function place() {
      var idx = 0; [].forEach.call(labels, function (l, i) { if (l.querySelector("input:checked")) idx = i; });
      t.style.width = "calc((100% - 4px) / " + labels.length + ")";
      t.style.transform = "translateX(" + idx * 100 + "%)";
    }
    seg.addEventListener("change", place); place(); places.push(place);
  });

  // 步進器：type=number 且有 data-stepper 的欄位
  [].forEach.call(document.querySelectorAll("input[data-stepper]"), function (inp) {
    var lab = document.querySelector('label[for="' + inp.id + '"]');
    var name = lab ? lab.firstChild.textContent.trim() : "";
    var box = document.createElement("div"); box.className = "stepper";
    var minus = document.createElement("button"), plus = document.createElement("button");
    minus.type = plus.type = "button"; minus.textContent = "−"; plus.textContent = "+";
    minus.setAttribute("aria-label", "減少" + name); plus.setAttribute("aria-label", "增加" + name);
    inp.parentNode.insertBefore(box, inp); box.appendChild(minus); box.appendChild(inp); box.appendChild(plus);
    var min = Number(inp.min || 0), max = inp.max ? Number(inp.max) : 99;
    function sync() { var v = Number(inp.value) || 0; minus.disabled = v <= min; plus.disabled = v >= max; }
    function step(d) { var c = Number(inp.value) || 0, v = c + d; if (d > 0 && v > max) v = Math.max(c, max); if (v < min) v = min;   /* 只在超出範圍時夾住 */ inp.value = v; fire(inp); sync(); }
    minus.addEventListener("click", function () { step(-1); });
    plus.addEventListener("click", function () { step(1); });
    inp.addEventListener("input", sync); sync();
  });

  // 金額滑桿：data-range="上限,級距"
  var syncers = [];
  [].forEach.call(document.querySelectorAll("input[data-range]"), function (inp) {
    var a = inp.getAttribute("data-range").split(","), max = Number(a[0]), step = Number(a[1] || 1000);
    var lab = document.querySelector('label[for="' + inp.id + '"]');
    var row = inp.closest(".f"); row.classList.add("has-range");
    var wrap = document.createElement("div"); wrap.className = "range";
    var r = document.createElement("input"); r.type = "range"; r.className = "sl"; r.min = 0; r.max = max; r.step = step;
    r.setAttribute("aria-label", (lab ? lab.firstChild.textContent.trim() : "") + "（滑桿）");
    var lo = document.createElement("span"), hi = document.createElement("span");
    lo.textContent = "0"; hi.textContent = short(max) + "+";
    lo.setAttribute("aria-hidden", "true"); hi.setAttribute("aria-hidden", "true");
    wrap.appendChild(lo); wrap.appendChild(r); wrap.appendChild(hi); row.appendChild(wrap);
    function paint() { r.style.setProperty("--p", (r.value / max * 100) + "%"); r.setAttribute("aria-valuetext", "NT$" + fmt(r.value)); }
    function fromText() { r.value = Math.min(max, parse(inp.value)); paint(); }
    r.addEventListener("input", function () { inp.value = fmt(r.value); paint(); fire(inp); });
    inp.addEventListener("input", fromText); inp.addEventListener("blur", fromText); fromText();
    syncers.push(fromText);
  });
  // 頁面腳本用程式改值時不會觸發 input，任何欄位變動後都重新對齊所有滑桿
  var resync = function () { syncers.forEach(function (f) { f(); }); places.forEach(function (f) { f(); }); };
  var later = function () { requestAnimationFrame(resync); };
  document.addEventListener("reset", function () { setTimeout(resync, 0); }, true);
  document.addEventListener("click", function (e) { if (e.target.closest("button")) setTimeout(later, 0); }, true);
  document.addEventListener("input", function () { requestAnimationFrame(resync); }, true);
  document.addEventListener("change", function () { requestAnimationFrame(resync); }, true);
})();
/* 動畫：頂欄捲動陰影、結果數字滾動與彈跳 */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hd = document.querySelector("header.site");
  var cur = document.querySelector("nav.main [aria-current]");
  if (cur && cur.parentNode.scrollWidth > cur.parentNode.clientWidth) cur.parentNode.scrollLeft = cur.offsetLeft - 16;
  var nav = document.querySelector("nav.main");
  if (nav) { var edge = function () { nav.classList.toggle("end", nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2); }; nav.addEventListener("scroll", edge, { passive: true }); edge(); }
  if (hd) { var on = function () { hd.classList.toggle("scrolled", window.scrollY > 8); }; addEventListener("scroll", on, { passive: true }); on(); }
  if (reduce) return;
  var RE = /\d[\d,]*/g;
  [].forEach.call(document.querySelectorAll(".verdict, .rod .lbl b, .big"), function (el) {
    if (el.closest("[aria-live]")) return;   // 讀屏播報區不做數字滾動，避免念出中間值
    var target = el.textContent, raf = 0, obs;
    var tpl = function (s) { return s.replace(RE, "#"); };
    var nums = function (s) { return (s.match(RE) || []).map(function (x) { return Number(x.replace(/,/g, "")); }); };
    obs = new MutationObserver(function () {
      var now = el.textContent;
      var prev = target; target = now; cancelAnimationFrame(raf);
      el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
      var from = nums(prev), to = nums(now);
      if (tpl(prev) !== tpl(now) || !to.length) return;   // 句型不同就直接顯示
      var t0 = performance.now(), D = 420;
      (function tick(t) {
        var k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3), i = 0;
        el.textContent = k < 1 ? now.replace(RE, function () { var v = from[i] + (to[i] - from[i]) * e; i++; return Math.round(v).toLocaleString("zh-TW"); }) : now;
        obs.takeRecords();                 // 丟掉自己寫入的紀錄，只回應頁面腳本的新結果
        if (k < 1) raf = requestAnimationFrame(tick);
      })(t0);
    });
    obs.observe(el, { childList: true, characterData: true, subtree: true });
  });
})();
