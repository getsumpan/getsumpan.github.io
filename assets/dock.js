/* 結果固定在畫面下方（手機）：結果區還在下面時，底部顯示大數字＋第一句話，點了跳到明細。 */
(function () {
  "use strict";
  var src = document.querySelector("[data-dock]"), res = document.getElementById("res");
  if (!src || !res) return;
  var big = src.querySelector(".big"), sub = src.querySelector(".verdict-sub");
  var bar = document.createElement("button");
  bar.type = "button"; bar.className = "sticky-res dock";
  bar.innerHTML = "<b></b><span></span><i>明細 ↓</i>";
  document.body.appendChild(bar);
  bar.addEventListener("click", function () { res.scrollIntoView({ behavior: "smooth", block: "start" }); });
  function first(s) { var m = String(s || "").match(/^[^。！？]*[。！？]?/); return m ? m[0] : ""; }
  function sync() { bar.querySelector("b").textContent = big ? big.textContent : ""; bar.querySelector("span").textContent = sub ? first(sub.textContent) : ""; }
  function chk() { bar.classList.toggle("on", res.getBoundingClientRect().top > window.innerHeight); }
  new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
  window.addEventListener("scroll", chk, { passive: true }); window.addEventListener("resize", chk);
  sync(); setTimeout(chk, 0);
})();
