const app=document.getElementById('app'),$=s=>app.querySelector(s);
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
const un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let draft={s:'',r:'',c:0,m:''};
// fireworks
const cv=document.getElementById('fx'),x=cv.getContext('2d');let ps=[],on=false;
function boom(px,py){cv.width=innerWidth;cv.height=innerHeight;const h=Math.random()*360;for(let i=0;i<60;i++){const a=Math.random()*7,v=Math.random()*5+1;ps.push({x:px,y:py,a:Math.cos(a)*v,b:Math.sin(a)*v,l:60,c:`hsl(${i%3?h:45},100%,70%)`})}if(!on){on=true;tick()}}
function tick(){x.clearRect(0,0,cv.width,cv.height);ps=ps.filter(p=>p.l-->0);for(const p of ps){p.x+=p.a;p.y+=p.b;p.b+=.07;x.globalAlpha=p.l/60;x.fillStyle=p.c;x.fillRect(p.x,p.y,3,3)}if(ps.length)requestAnimationFrame(tick);else on=false}
function create(){app.innerHTML=`<h1>Wishify 2027</h1><p>Make a New Year surprise for someone you love.</p><form><input name="s" placeholder="Your name" maxlength="24" required><input name="r" placeholder="Their name" maxlength="24" required><h2>Choose a card</h2><div class="grid"></div><textarea name="m" rows="6" maxlength="1500" placeholder="Write your personal letter" required></textarea><button>Preview gift</button></form>`;
const f=$('form'),g=$('.grid');f.s.value=draft.s;f.r.value=draft.r;f.m.value=draft.m;
g.innerHTML=CARDS.map((c,i)=>`<button type="button" aria-label="${c[0].replace(/"/g,'')}" aria-pressed="${i===draft.c}">${card(i,'You','Me')}</button>`).join('');
[...g.children].forEach((b,i)=>b.onclick=()=>{draft.c=i;[...g.children].forEach((e,j)=>e.setAttribute('aria-pressed',i===j))});
f.onsubmit=e=>{e.preventDefault();Object.assign(draft,{s:f.s.value.trim(),r:f.r.value.trim(),m:f.m.value.trim()});if(draft.s&&draft.r&&draft.m)open_(draft,preview)}}
function open_(d,after){scrollTo(0,0);app.innerHTML=`<h1>Someone Special Has Sent You a Gift!</h1><div class="box"><div class="base"></div><div class="lid"></div></div><button>OPEN YOUR GIFT</button>`;
$('button').onclick=e=>{e.target.disabled=true;$('.box').classList.add('open');boom(innerWidth/2,innerHeight/2);setTimeout(()=>reveal(d,after),1200)}}
function reveal(d,after){app.innerHTML=`<div class="rise">${card(d.c,d.r,d.s)}</div><p>Tap the card for fireworks</p><h2>A Personal Letter For You</h2><div class="env"><div class="seal">W</div></div><button id="l">OPEN YOUR LETTER</button><div id="after"></div>`;
$('svg').onclick=e=>boom(e.clientX,e.clientY);
$('#l').onclick=e=>{e.target.remove();$('.env').classList.add('open');$('.seal').remove();setTimeout(()=>{const p=document.createElement('div');p.className='paper rise';p.textContent=d.m+'\n\n— '+d.s;$('.env').replaceWith(p)},800)};
after&&after($('#after'))}
function preview(el){el.innerHTML=`<p>This is your preview. Anyone who has the full link can open the gift for 24 hours.</p><button id="e">Edit</button><button id="ok">Create gift link</button><p role="alert"></p>`;
$('#e').onclick=create;
$('#ok').onclick=async e=>{e.target.disabled=true;try{
const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(draft)));
const res=await fetch('/api/gifts',{method:'POST',body:JSON.stringify({iv:b64(iv),data:b64(data)})});if(!res.ok)throw 0;
done(location.origin+'/g/'+(await res.json()).id+'#'+b64(await crypto.subtle.exportKey('raw',key)))
}catch{e.target.disabled=false;$('[role=alert]').textContent='Could not create the link. Check your connection and try again.'}}}
function done(url){const snap={...draft};scrollTo(0,0);app.innerHTML=`<h1>Your Surprise Gift Is Ready!</h1><p>Share this link only with your recipient. It stops working after 24 hours.</p><a class="btn" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a><button id="c">Copy Gift Link</button><button id="p">Preview Gift</button><input readonly>`;
$('a').href='https://wa.me/?text='+encodeURIComponent('I made a New Year surprise for you 🎁\n'+url);$('input').value=url;
$('#c').onclick=async e=>{try{await navigator.clipboard.writeText(url);e.target.textContent='Copied'}catch{$('input').select()}};
$('#p').onclick=()=>open_(snap,el=>{el.innerHTML='<button>Back to link</button>';el.firstChild.onclick=()=>done(url)})}
async function view(){const id=location.pathname.slice(3),fail=t=>app.innerHTML=`<h1>${t}</h1><a class="btn" href="/">Create a gift</a>`;
try{const res=await fetch('/api/gifts/'+encodeURIComponent(id));if(res.status===404)return fail('This gift has expired or the link is wrong');if(!res.ok)return fail('Could not load the gift. Please try again');
const j=await res.json(),key=await crypto.subtle.importKey('raw',un(location.hash.slice(1)),'AES-GCM',false,['decrypt']);
open_(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(j.iv)},key,un(j.data)))))}catch{fail('This link is incomplete. Ask the sender to share it again')}}
onhashchange=()=>location.reload();
location.pathname.startsWith('/g/')?view():create();
