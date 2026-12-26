/* One local transfer at a time. Keep the accepted result for the TV to read,
   and close the HTTP listener as soon as the phone finishes sending. */
var http=require("http"),os=require("os"),crypto=require("crypto"),qs=require("querystring");
var page=require("./phone-page"),current=null,CHUNK=64000;
function lanIp(){
  var n=os.networkInterfaces(),best="";
  Object.keys(n).forEach(function(k){(n[k]||[]).forEach(function(a){
    if((a.family==="IPv4"||a.family===4)&&!a.internal&&!best)best=a.address;
  });});
  return best;
}
function unpack(f){
  function value(k){return typeof f[k]==="string"?f[k].trim():"";}
  var type=value("kind")||"xtream",name=value("name").slice(0,60);
  if(type==="m3u"&&/^https?:\/\/[^\s]+$/i.test(value("url")))return {kind:type,name:name,url:value("url")};
  if(type==="stalker"&&value("portal")&&/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(value("mac"))){
    return {kind:type,name:name,portal:value("portal"),mac:value("mac").toUpperCase()};
  }
  if(type==="xtream"&&value("server")&&value("user")&&value("pass")){
    var port=value("port");
    if(port&&(!/^\d+$/.test(port)||+port<1||+port>65535))return null;
    return {kind:type,name:name,server:value("server"),port:port,user:value("user"),pass:value("pass")};
  }
  return null;
}
function closeListener(s){
  if(s.server){try{s.server.close();}catch(e){}s.server=null;}
}
function stop(token){
  var s=current;
  if(!s||token&&token!==s.token)return;
  current=null;clearTimeout(s.timer);closeListener(s);
  s.file=null;s.result=null;
}
function handle(s,q,r){
  var parts=q.url.split("?"),pathname=parts[0],file=pathname==="/file";
  function reply(code,text,html){
    r.writeHead(code,{"content-type":(html?"text/html":"text/plain")+"; charset=utf-8","cache-control":"no-store","connection":"close"});
    r.end(text);
  }
  function expired(){reply(403,s.ar?"انتهت صلاحية الرابط. امسح الرمز مجددًا.":"Link expired. Scan the code again.");}
  function invalid(){reply(400,s.ar?"راجع البيانات أو ملف القائمة وحاول من جديد.":"Check the details or playlist file and try again.");}
  if(s!==current||s.result)return expired();
  if(q.method==="GET"&&pathname==="/"){
    if(qs.parse(parts[1]||"").t!==s.token)return expired();
    return reply(200,page(s),true);
  }
  if(q.method!=="POST"||(!file&&pathname!=="/submit"))return reply(404,"");
  if(file&&(s.mode==="key"||q.headers["x-pair"]!==s.token))return expired();
  var limit=file?8388608:65536,size=0,buffers=[];
  q.on("data",function(b){
    size+=b.length;
    if(size<=limit)buffers.push(b);
  });
  q.on("end",function(){
    if(s!==current||s.result)return expired();
    if(!size||size>limit)return invalid();
    var body=Buffer.concat(buffers).toString("utf8"),result;
    if(file){
      if(!/^#EXTM3U|^#EXTINF|^https?:\/\//im.test(body.replace(/^\uFEFF/,""))||/#EXT-X-STREAM-INF|#EXT-X-TARGETDURATION/.test(body))return invalid();
      try{
        result={kind:"file",name:decodeURIComponent(q.headers["x-name"]||"").slice(0,60),
          fileName:decodeURIComponent(q.headers["x-file"]||"playlist.m3u").slice(0,120),size:size,length:body.length};
      }catch(e){return invalid();}
      s.file=body;
    }else{
      var f=qs.parse(body);
      if(f.t!==s.token)return expired();
      if(s.mode==="key"){
        if(typeof f.key!=="string"||!f.key.trim()||f.key.length>8192)return invalid();
        result={key:f.key.trim()};
      }else result=unpack(f);
      if(!result)return invalid();
    }
    s.result=result;
    reply(200,s.ar?"وصلت البيانات. أكمل على التلفزيون.":"Received. Continue on your TV.");
    closeListener(s);
  });
}
function start(cb,mode,label,lang){
  stop();
  var port=8765,tries=0,ip=lanIp();
  if(!ip)return cb({error:"The TV has no home network address. Check Wi-Fi or cable."});
  var s=current={ar:lang==="ar",mode:mode,label:String(label||"").slice(0,60),token:crypto.randomBytes(16).toString("hex")};
  function listen(){
    var server=http.createServer(function(q,r){handle(s,q,r);});
    s.server=server;
    server.once("error",function(e){
      if(s!==current)return;
      if(e.code==="EADDRINUSE"&&tries++<10){port++;listen();}
      else{stop(s.token);cb({error:"Could not open a port."});}
    });
    server.listen(port,ip,function(){
      if(s!==current){server.close();return;}
      s.timer=setTimeout(function(){stop(s.token);},600000);
      cb({ip:ip,port:port,token:s.token,url:"http://"+ip+":"+port+"/?t="+s.token});
    });
  }
  listen();
}
function poll(token,offset){
  var s=current;
  if(!s||token!==s.token)return {done:false,expired:true};
  if(!s.result)return {done:false};
  if(s.file)return {done:true,data:s.result,text:s.file.substr(Math.max(0,offset|0),CHUNK)};
  return {done:true,data:s.result};
}
module.exports={start:start,poll:poll,stop:stop};
