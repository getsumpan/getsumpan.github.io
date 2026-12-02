/* 貓頭鷹免費貼圖：點圖開下方面板，分享（Web Share API 傳圖片檔）或下載。不收任何資料。
   iPhone 要求 share() 在點擊當下呼叫，所以圖片檔先預載，點擊時直接分享。 */
(function(){
  var grid=document.getElementById('stkGrid'); if(!grid) return;
  var sheet=document.getElementById('stkSheet'), big=document.getElementById('stkBig'),
      title=document.getElementById('stkTitle'), save=document.getElementById('stkSave'),
      share=document.getElementById('stkShare'), hint=document.getElementById('stkHint'),
      all=document.getElementById('stkAll'), cur=null, files={};
  var NS=['01','02','03','04','05','06','07','08','09'];
  var inApp=/\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
  if(inApp) document.getElementById('stkLine').hidden=false;
  var shareOK=!!navigator.canShare;
  function load(n){
    if(files[n]) return;
    files[n]='loading';
    fetch('img/'+n+'.png').then(function(r){ if(!r.ok) throw 0; return r.blob(); })
      .then(function(b){ files[n]=new File([b],'sumpan-owl-'+n+'.png',{type:'image/png'}); })
      .catch(function(){ files[n]=null; });
  }
  if(shareOK) window.addEventListener('load',function(){ NS.forEach(load); });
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
    if(shareOK) load(cur);
    if(sheet.showModal) sheet.showModal(); else sheet.setAttribute('open','');
  }
  grid.addEventListener('click',function(e){ var b=e.target.closest('button[data-n]'); if(b) open(b); });
  document.getElementById('stkClose').addEventListener('click',close);
  sheet.addEventListener('click',function(e){ if(e.target===sheet) close(); });
  share.addEventListener('click',function(){
    var fs=shareOK && ready([cur]);
    if(fs){ navigator.share({files:fs}).catch(function(){}); return; }
    hint.hidden=false; save.click();   // 不支援分享：改成下載
  });
  all.addEventListener('click',function(e){
    var fs=shareOK && ready(NS);
    if(!fs) return;                    // 不支援或還沒載完：照常下載 ZIP
    e.preventDefault();
    navigator.share({files:fs}).catch(function(){});
  });
})();
