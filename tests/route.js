/* Flying inside a system: the drawn line stays smooth and keeps clear of the sun, also to a planet on the far side.
   node tests/route.js [phone]   needs npm start in a second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs'),PH=process.argv.includes('phone'),N=`tests/shots/route-${PH?'phone':'desktop'}-`;
(async()=>{fs.mkdirSync('tests/shots',{recursive:true});const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),bad=[],errs=[];
const p=await(await b.newContext({viewport:PH?{width:390,height:844}:{width:1360,height:860},deviceScaleFactor:+process.env.DPR||1,hasTouch:PH,isMobile:PH})).newPage();p.on('pageerror',e=>errs.push(String(e)));
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/*.googleapis.com/**',r=>r.abort());
/* The clock only moves when the test says so. */
await p.addInitScript(()=>{let now=1000,q=[],id=0;performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!=i)};window.__adv=(ms,dt)=>{dt=dt||50;const e=now+ms;while(now<e){now+=dt;const r=q;q=[];for(const[,f]of r)f(now)}}});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);
const ok=(t,v,x)=>{if(!v)bad.push(t);console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))},shot=n=>p.screenshot({path:N+n+'.png'});
await p.evaluate(()=>{ACT.side(0);TUT=null;G.tut='';document.querySelector('#tut').hidden=true;renderAll();setView('orr');__adv(200,50);
 /* Fly between the innermost and an outer planet that stands `off` radians beside the exact far side. Returns the last line drawn on the way, as points on the screen. */
 window.fly=(off,ms,back)=>{const s=cur(),last=s.pl.length-1;FLY=null;BUSY=false;G.pos=back?last:0;s.pl[0].a=0;s.pl[last].a=0;const w=i=>{const q=bodyPos(i,performance.now()/1000);return Math.atan2(q[2],q[0])};s.pl[last].a=w(0)-w(last)+Math.PI+off;
  FLY={from:G.pos,to:back?0:last,t0:performance.now(),dur:1100,go(){}};BUSY=true;const c=document.querySelector('#lov').getContext('2d'),M=c.moveTo,L=c.lineTo;let P=[],best=[];
  c.moveTo=function(x,y){P=[[x,y]];return M.call(this,x,y)};c.lineTo=function(x,y){P.push([x,y]);if(P.length>best.length)best=P;return L.call(this,x,y)};__adv(ms-50,50);best=[];__adv(50,50);delete c.moveTo;delete c.lineTo;return best};
 /* sharpest corner of a line, in degrees */
 window.kink=P=>{let m=0;P=P.filter((q,i)=>!i||Math.hypot(q[0]-P[i-1][0],q[1]-P[i-1][1])>.5);for(let i=2;i<P.length;i++){const a=Math.atan2(P[i-1][1]-P[i-2][1],P[i-1][0]-P[i-2][0]),b=Math.atan2(P[i][1]-P[i-1][1],P[i][0]-P[i-1][0]);m=Math.max(m,Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a))))}return Math.round(m*57.3)}});
for(const back of [false,true])for(const off of [0,.03,-.03,.2,.6,1.5]){const r=await p.evaluate(([o,b])=>{const P=fly(o,1000,b);return{n:P.length,k:kink(P)}},[off,back]);if(!off||off==.03)await shot((back?'back':'out')+off);ok(`smooth ${back?'inwards':'outwards'}, ${off} beside the far side`,r.n>15&&r.k<25,r)}
/* Every sun, single and twin, from every direction: never closer to the middle than asked for, and no jumps. */
const w=await p.evaluate(()=>{let low=99,jump=0,side=0;for(const k in STAR)for(const q of [1,1.36])for(const [i,j] of [[0,1],[0,4],[2,3],[4,0]])for(let t=0;t<6.28;t+=.02){const n=STAR[k].r*q+12,at=(i,a)=>[Math.cos(a)*orbR(i),0,Math.sin(a)*orbR(i)],f={},r=flyRoute(f,at(i,1),at(j,1+t),n),Z=at(j,1+t);let o=r(0),L=0;for(let u=1;u<=100;u++){const m=r(u/100);L=Math.max(L,Math.hypot(m[0]-o[0],m[1]-o[1]));low=Math.min(low,Math.hypot(...m)-n);o=m}jump=Math.max(jump,L,Math.hypot(o[0]-Z[0],o[1]-Z[2])*99);
 const d=f.side,r2=flyRoute(f,at(i,1),at(j,1+t+.02),n)(.5),r1=r(.5);side=Math.max(side,Math.hypot(r1[0]-r2[0],r1[1]-r2[1]))}return[low,jump,side].map(x=>+x.toFixed(2))});
ok('keeps clear of every sun',w[0]>-.01,w[0]);ok('even steps from start to end',w[1]<6,w[1]);ok('does not change sides on the way',w[2]<6,w[2]);
ok('no errors',!errs.length,errs);await b.close();process.exit(bad.length?1:0)})();
