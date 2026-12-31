const {spawn}=require('child_process'),assert=require('assert'),{webcrypto:c}=require('crypto');
const s=spawn('node',['server.js'],{env:{PATH:process.env.PATH,PORT:'3999',TTL:'2'},stdio:'pipe'});let log='';s.stdout.on('data',d=>log+=d);s.stderr.on('data',d=>log+=d);
const wait=t=>new Promise(r=>setTimeout(r,t)),u='http://localhost:3999/api/gifts',e=b=>Buffer.from(b).toString('base64url');
async function make(m){const key=await c.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']),iv=c.getRandomValues(new Uint8Array(12));
const data=await c.subtle.encrypt({name:'AES-GCM',iv},key,Buffer.from(m));const r=await fetch(u,{method:'POST',body:JSON.stringify({iv:e(iv),data:e(data)})});assert.equal(r.status,201);return{key,m,id:(await r.json()).id}}
const read=async(g,key)=>{const j=await(await fetch(u+'/'+g.id)).json();return Buffer.from(await c.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(j.iv,'base64url')},key,Buffer.from(j.data,'base64url'))).toString()};
(async()=>{try{await wait(500);const a=await make('secret A'),b=await make('secret B');assert.notEqual(a.id,b.id);
for(const g of[a,b])assert.equal(await read(g,g.key),g.m);await assert.rejects(read(b,a.key));
assert.equal((await fetch(u+'/'+'x'.repeat(22))).status,404);await wait(2200);assert.equal((await fetch(u+'/'+a.id)).status,404);
assert(!log.includes('secret'));console.log('All API tests passed')}finally{s.kill()}})();
