const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {UPSTASH_REDIS_REST_URL:U,UPSTASH_REDIS_REST_TOKEN:T,NODE_ENV,PORT=3000}=process.env;
const TTL=+(NODE_ENV==='production'?86400:process.env.TTL||86400);
if(NODE_ENV==='production'&&!(U&&T)){console.error('Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN');process.exit(1)}
const mem=new Map(); // local testing only
async function redis(...c){
 if(!U){const[op,k,v]=c,e=mem.get(k),live=e&&e.x>Date.now();if(op==='GET')return live?e.v:null;if(live)return null;mem.set(k,{v,x:Date.now()+TTL*1000});return 'OK'}
 const r=await fetch(U,{method:'POST',headers:{Authorization:'Bearer '+T},body:JSON.stringify(c)});
 if(!r.ok)throw 0;return (await r.json()).result}
const hits=new Map();setInterval(()=>hits.clear(),60000).unref();
const types={'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html; charset=utf-8'};
http.createServer(async(q,s)=>{
 const send=(c,b,t='application/json')=>{s.writeHead(c,{'Content-Type':t,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'"});s.end(b)};
 try{
  const p=q.url.split('?')[0];
  if(q.method==='POST'&&p==='/api/gifts'){
   const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',').pop().trim(),n=(hits.get(ip)||0)+1;hits.set(ip,n);
   if(n>15)return send(429,'{}');
   let b='';for await(const d of q){b+=d;if(b.length>12000)return send(413,'{}')}
   let j;try{j=JSON.parse(b)}catch{return send(400,'{}')}
   if(!/^[\w-]{43,}$|^[\w-]{16,}$/.test(j.iv)||!/^[\w-]{20,11000}$/.test(j.data))return send(400,'{}');
   const id=crypto.randomBytes(16).toString('base64url');
   if(await redis('SET','g:'+id,JSON.stringify({iv:j.iv,data:j.data}),'EX',String(TTL),'NX')!=='OK')throw 0;
   return send(201,JSON.stringify({id}))}
  const m=p.match(/^\/api\/gifts\/([\w-]{22})$/);
  if(m){const v=await redis('GET','g:'+m[1]);return v?send(200,v):send(404,'{}')}
  const f=p==='/'||p.startsWith('/g/')?'index.html':path.basename(p);
  const file=path.join(__dirname,'public',f);
  if(!fs.existsSync(file))return send(404,'Not found','text/plain');
  let body=fs.readFileSync(file);
  if(f==='index.html')body=String(body).replaceAll('__ORIGIN__',process.env.RENDER_EXTERNAL_URL||'http://localhost:'+PORT);
  send(200,body,types[path.extname(f)])
 }catch{send(500,'{}')} // nothing about requests is logged
}).listen(PORT);
