/* 操作簡化共用（2026-11-30）
 * 1. 「進階（選填）」裡有和預設不同的值（例如存檔還原）就自動打開，讓人看得到影響結果的數字。
 * 2. 手機底部結果列：結果區還在下面時，顯示大數字＋第一句話，點了跳到明細。 */
(function () {
  "use strict";
  function changed(el) {
    if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
    if (el.tagName === "SELECT") { var di = [].findIndex.call(el.options, function (o) { return o.defaultSelected; }); return el.selectedIndex !== (di < 0 ? 0 : di); }
    if (el.hasAttribute("data-derived")) return el.dataset.touched === "1";   // 由其他欄位推算的值，使用者改過才算
    return el.value !== el.defaultValue;
  }
  // 等各工具還原存檔後再檢查
  setTimeout(function () {
    [].forEach.call(document.querySelectorAll("details.adv"), function (d) {
      if ([].some.call(d.querySelectorAll("input,select"), function (el) { return el.id !== "start" && changed(el); })) d.open = true;
    });
  }, 0);
  var src = document.querySelector("[data-dock]"), res = document.getElementById("res");
  if (!src || !res) return;
  var big = src.querySelector(".big"), sub = src.dataset.dockSub ? document.getElementById(src.dataset.dockSub) : src.querySelector(".verdict-sub"), full = !src.dataset.dockSub;
  var bar = document.createElement("button");
  bar.type = "button"; bar.className = "sticky-res dock";
  bar.innerHTML = "<b></b><span></span><i>明細 ↓</i>";
  document.body.appendChild(bar);
  bar.addEventListener("click", function () { res.scrollIntoView({ behavior: "smooth", block: "start" }); });
  function first(s) { var m = String(s || "").match(/^[^。！？]*[。！？]?/); return m ? m[0] : ""; }
  function zero() { var s = big ? big.textContent : ""; return /\d/.test(s) && !/[1-9]/.test(s); }
  function sync() {
    bar.querySelector("b").textContent = big ? big.textContent : "";
    bar.querySelector("span").textContent = zero() && src.dataset.dockZero ? src.dataset.dockZero : sub ? (full ? first(sub.textContent) : sub.textContent) : "";
    chk();
  }
  function chk() { var empty = !big || big.dataset.empty === "1" || !/\d/.test(big.textContent);   // 還沒輸入或算不出來（—）才不顯示；結果是 0 照樣顯示
    bar.classList.toggle("on", !empty && res.getBoundingClientRect().top > window.innerHeight); }
  new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["data-empty"] });
  window.addEventListener("scroll", chk, { passive: true }); window.addEventListener("resize", chk);
  document.addEventListener("toggle", chk, true);   // 打開／收起「進階」會把結果推上推下
  sync(); setTimeout(chk, 0);
})();
