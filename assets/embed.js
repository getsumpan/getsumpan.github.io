/* 嵌入說明頁：選工具 → 換預覽與嵌入碼；一鍵複製。 */
(function () {
  "use strict";
  var box = document.querySelector(".emb-pick"); if (!box) return;
  var sel = document.getElementById("emb-sel"), code = document.getElementById("emb-code"),
      frame = document.getElementById("emb-frame"), msg = document.getElementById("emb-msg");
  function show() {
    var t = box.querySelector('template[data-i="' + sel.value + '"]'); if (!t) return;
    code.value = t.innerHTML.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
    frame.src = t.getAttribute("data-src"); frame.height = t.getAttribute("data-h");
    msg.textContent = "";
  }
  sel.addEventListener("change", show);
  code.addEventListener("focus", function () { code.select(); });
  document.getElementById("emb-copy").addEventListener("click", function () {
    function ok() { msg.textContent = box.getAttribute("data-ok"); }
    function fail() { code.focus(); code.select(); msg.textContent = box.getAttribute("data-fail"); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code.value).then(ok, function () {
      code.select(); try { document.execCommand("copy") ? ok() : fail(); } catch (e) { fail(); }
    });
    else { code.select(); try { document.execCommand("copy") ? ok() : fail(); } catch (e) { fail(); } }
  });
  show();
})();
