/* 貓頭鷹免費貼圖：點圖開下方面板，分享（Web Share API 傳圖片檔）或下載。不收任何資料。
   iPhone 要求 share() 在點擊當下呼叫，所以圖片檔先預載，點擊時直接分享。
   iPhone 的下載會進「檔案」App，所以「存到手機」也優先用分享選單（可選「儲存影像」）。 */
(function(){
  var grid=document.getElementById('stkGrid'); if(!grid) return;
  var sheet=document.getElementById('stkSheet'), big=document.getElementById('stkBig'),
      title=document.getElementById('stkTitle'), save=document.getElementById('stkSave'),
      share=document.getElementById('stkShare'), hint=document.getElementById('stkHint'),
      all=document.getElementById('stkAll'), allLabel=all.textContent, cur=null, files={}, left=0;
  var NS=['01','02','03','04','05','06','07','08','09'];
  var inApp=/\bLine\/|FBAN|FBAV|Instagram|Barcelona/i.test(navigator.userAgent);
  if(inApp) document.getElementById('stkLine').hidden=false;
  var shareOK=false;
  try{ shareOK=!!(navigator.canShare && navigator.canShare({files:[new File([''],'t.png',{type:'image/png'})]})); }catch(e){}
  function allDone(){ all.textContent=allLabel; all.removeAttribute('aria-disabled'); }
  function load(n){
    if(n in files) return;
    files[n]='loading'; left++;
    fetch('img/'+n+'.png').then(function(r){ if(!r.ok) throw 0; return r.blob(); })
      .then(function(b){ files[n]=new File([b],'sumpan-owl-'+n+'.png',{type:'image/png'}); })
      .catch(function(){ files[n]=null; })
      .then(function(){ if(--left===0) allDone(); });
  }
  if(shareOK){
    all.textContent='準備中…'; all.setAttribute('aria-disabled','true');
    if(document.readyState==='complete') NS.forEach(load);
    else window.addEventListener('load',function(){ NS.forEach(load); });
  }
  function ready(ns){
    var fs=ns.map(function(n){ return files[n]; });
    if(fs.some(function(f){ return !(f instanceof File); })) return null;
    try{ return navigator.canShare({files:fs}) ? fs : null; }catch(e){ return null; }
  }
  function close(){ if(sheet.close) sheet.close(); else sheet.removeAttribute('open'); }
  function open(btn){
    cur=btn.getAttribute('data-n'); var alt=btn.querySelector('img').alt;
    big.src='img/'+cur+'.png'; big.alt=alt; title.textContent=alt;
    save.href='img/'+cur+'.png'; save.setAttribute('download','sumpan-owl-'+cur+'.png');
    hint.hidden=!inApp;
    if(sheet.showModal) sheet.showModal(); else sheet.setAttribute('open','');
  }
  function shareCur(e){
    var fs=shareOK && ready([cur]);
    if(fs){ if(e) e.preventDefault(); navigator.share({files:fs}).catch(function(){}); return true; }
    return false;
  }
  grid.addEventListener('click',function(e){ var b=e.target.closest('button[data-n]'); if(b) open(b); });
  document.getElementById('stkClose').addEventListener('click',close);
  sheet.addEventListener('click',function(e){ if(e.target===sheet) close(); });
  share.addEventListener('click',function(){
    if(shareCur()) return;
    hint.hidden=false; save.click();   // 不支援分享：改成下載
  });
  save.addEventListener('click',function(e){
    if(e.isTrusted===false) return;    // 由「傳給朋友」轉來的下載
    if(!shareCur(e)) hint.hidden=false;
  });
  all.addEventListener('click',function(e){
    if(!shareOK) return;               // 不支援分享檔案：照常下載 ZIP
    e.preventDefault();
    var fs=ready(NS);
    if(fs){ navigator.share({files:fs}).catch(function(){}); return; }
    if(left===0) location.href=all.getAttribute('href');   // 預載失敗：改下載 ZIP
  });
})();
