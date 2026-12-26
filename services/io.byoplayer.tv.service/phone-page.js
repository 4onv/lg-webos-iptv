/* All assets are local. The short-lived pairing link never leaves this page. */
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
module.exports=function(session){
  var ar=session.ar,key=session.mode==="key";
  function t(a,b){return ar?a:b;}
  function input(name,label,type,optional){
    return '<label>'+esc(label)+'<input dir="'+(name==="name"?"auto":"ltr")+'" name="'+name+'" type="'+(type||"text")+'"'+(optional?"":" required")+'></label>';
  }
  var head='<!doctype html><html lang="'+t("ar","en")+'" dir="'+t("rtl","ltr")+'"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>oTTo</title>'+
    '<style>*{box-sizing:border-box}body{margin:0;background:#081420;color:#f4faff;font:17px/1.5 Arial,sans-serif}'+
    'main{max-width:520px;margin:auto;padding:26px 22px}b{font-size:26px;color:#5fe7cd}h1{font-size:26px;margin:16px 0}'+
    'p{font-size:16px;color:#b8cedd}label{display:block;margin:14px 0}input,select,button{display:block;margin-top:5px;width:100%;'+
    'border:1px solid #375068;padding:13px;border-radius:12px;font:inherit;background:#13283b;color:white}'+
    'button{font-weight:bold;background:#5fe7cd;color:#081420;border:0;margin-top:24px}button:disabled{opacity:.6}'+
    'fieldset{padding:0;border:none;margin:0}#error{color:#ffb6ab}small{color:#bad4e1}</style></head><body><main><b>oTTo</b>';
  var form='<h1>'+esc(key?session.label:t("إضافة إلى التلفزيون","Add to your TV"))+'</h1>'+
    '<form method="post" action="/submit" autocomplete="off" autocapitalize="off" spellcheck="false" autocorrect="off">'+
    '<input type="hidden" name="t" value="'+esc(session.token)+'">';
  if(key)form+=input("key",session.label||"Text");
  else form+='<label>'+t("نوع المصدر","Source type")+'<select name="kind" id="kind" data-file="'+(session.mode==="file"?1:0)+'">'+
    '<option value="xtream">Xtream</option><option value="m3u">'+t("رابط M3U","M3U link")+'</option>'+
    '<option value="file">'+t("ملف M3U","M3U file")+'</option><option value="stalker">Stalker</option></select></label>'+
    input("name",t("اسم القائمة (اختياري)","Playlist name (optional)"),"text",true)+
    '<fieldset id="xtream">'+input("server",t("عنوان السيرفر","Server address"))+input("port",t("المنفذ (اختياري)","Port (optional)"),"number",true)+
    input("user",t("اسم المستخدم","Username"))+input("pass",t("كلمة المرور","Password"),"password")+'</fieldset>'+
    '<fieldset id="m3u" hidden disabled>'+input("url",t("رابط القائمة","Playlist URL"),"url")+'</fieldset>'+
    '<fieldset id="stalker" hidden disabled>'+input("portal",t("عنوان البوابة","Portal address"))+input("mac",t("عنوان MAC","MAC address"))+'</fieldset>'+
    '<fieldset id="file" hidden disabled><label>'+t("اختر ملف القائمة","Choose a playlist file")+
    '<input id="playlist" type="file" required accept=".m3u,.m3u8,.txt,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain"></label><small>M3U / M3U8 · UTF-8 · 8 MB</small></fieldset>';
  return head+form+'<button>'+t("إرسال إلى التلفزيون","Send to TV")+'</button><p id="error" role="alert"></p></form><p>'+
    t("استخدم شبكة منزلية موثوقة. النقل محلي عبر HTTP غير مشفّر.","Use a trusted home network. This local HTTP transfer is unencrypted.")+
    '</p></main><script>('+handleForm.toString()+')();</script></body></html>';
};
function handleForm(){
  var form=document.forms[0],kind=document.getElementById("kind"),ar=document.documentElement.lang==="ar";
  var error=document.getElementById("error"),send=form.querySelector("button");
  if(kind){
    if(kind.getAttribute("data-file")==="1"){kind.value="file";kind.disabled=true;}
    kind.onchange=function(){
      var fields=form.querySelectorAll("fieldset");
      for(var i=0;i<fields.length;i++)fields[i].hidden=fields[i].disabled=fields[i].id!==kind.value;
      error.textContent="";
    };
    kind.onchange();
  }
  form.onsubmit=function(e){
    e.preventDefault();
    var req=new XMLHttpRequest(),file=kind&&kind.value==="file",body;
    if(file){
      body=document.getElementById("playlist").files[0];
      if(!body||!body.size||body.size>8388608){error.textContent=ar?"اختر ملفًا حتى ٨ ميجابايت.":"Choose a file up to 8 MB.";return;}
      req.open("POST","/file");
      req.setRequestHeader("X-Pair",form.elements.t.value);
      req.setRequestHeader("X-Name",encodeURIComponent(form.elements.namedItem("name").value||body.name));
      req.setRequestHeader("X-File",encodeURIComponent(body.name));
    }else{
      req.open("POST","/submit");
      req.setRequestHeader("Content-Type","application/x-www-form-urlencoded");
      var parts=[];
      new FormData(form).forEach(function(v,k){parts.push(encodeURIComponent(k)+"="+encodeURIComponent(v));});
      body=parts.join("&");
    }
    send.disabled=true;error.textContent="";
    req.timeout=60000;
    req.onload=function(){
      if(req.status===200){document.querySelector("main").textContent=req.responseText;return;}
      send.disabled=false;error.textContent=req.responseText;
    };
    req.onerror=req.ontimeout=function(){send.disabled=false;error.textContent=ar?"تعذّر الإرسال. امسح الرمز من جديد.":"Transfer failed. Scan the code again.";};
    req.send(body);
  };
}
