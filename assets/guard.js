/* 不允許本站被其他網站用 iframe 嵌入（GitHub Pages 無法設 frame-ancestors 標頭）：被嵌入時整頁隱藏，並嘗試跳出。 */
if (window.top !== window.self) { document.documentElement.hidden = true; try { window.top.location = window.self.location.href; } catch (e) { /* 被瀏覽器擋下時維持隱藏 */ } }
