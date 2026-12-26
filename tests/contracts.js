/* What a contract pays is on screen everywhere it is listed: research data, a captain, or credits only. Also with all three slots full.
   node tests/contracts.js [desktop|phone] [en|de]   needs npm start in a second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs');const [,,DEV='desktop',LG='en']=process.argv,PH=DEV=='phone',N=`tests/shots/contracts-${DEV}-${LG}-`,DE=LG=='de';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await(await b.newContext({viewport:PH?{width:390,height:844}:{width:1360,height:860},deviceScaleFactor:+process.env.DPR||1,hasTouch:PH,isMobile:PH,locale:DE?'de-DE':'en-US'})).newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/*.googleapis.com/**',r=>r.abort());
/* The clock only moves when the test says so. */
await p.addInitScript(()=>{window.LANG_MISS=[];let now=1000,q=[],id=0;performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!=i)};window.__adv=(ms,dt)=>{dt=dt||50;const e=now+ms;while(now<e){now+=dt;const r=q;q=[];for(const[,f]of r)f(now)}}});
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))},ev=(f,a)=>p.evaluate(f,a),shot=async n=>{await ev(()=>__adv(300,100));await p.screenshot({path:N+n+'.png',timeout:80000})};
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(1200);
/* One contract of each kind: three taken, the rest on offer. */
const made=await ev(()=>{ACT.side(0);TUT=null;G.tut='';document.querySelector('#tut').hidden=true;G.day=30;G.capD=0;G.missions=[];const all=[];for(let i=0;i<60;i++)all.push(...genMissions(sys(0),4));const f=t=>all.find(m=>t=='cap'?m.cap:m.type==t&&!m.cap);G.missions=['bounty','cap','courier'].map(f);window.OFFER=['survey','bounty','cap','haul','escort','patrol'].map(f);renderAll();return G.missions.concat(OFFER).every(Boolean)});
ok('one contract of each kind',made);
const W=DE?{d:/\d+ Daten/,c:/Kapitän: /,o:/nur Credits/}:{d:/\d+ data/,c:/Captain: /,o:/credits only/};
/* Each row says exactly what finish() will give. */
const rows=async(n,q,list,only)=>{const r=await ev(([q,l])=>{const M=l=='yours'?G.missions:cur().missions;return[...document.querySelectorAll(q)].map((e,i)=>({t:e.innerText.replace(/\s+/g,' '),y:M[i].type,d:!!M[i].data,c:!!M[i].cap,out:e.scrollWidth>e.clientWidth+1}))},[q,list]);
 ok(n,r.length==(list=='yours'?3:6)&&r.every(x=>W.d.test(x.t)==x.d&&W.c.test(x.t)==x.c&&W.o.test(x.t)==(only&&!x.d&&!x.c)&&!x.out),r.map(x=>x.t))};
if(PH)await shot('chart');await rows('list beside the chart','#sMis .mw','yours',false);if(!PH)await shot('chart');
/* a fresh mday, or docking draws new offers */
await ev(()=>{cur().mday=G.day;cur().missions=OFFER;ACT.dock();BTAB='mis';renderAll()});await rows('your contracts at the station','.mine>span','yours',true);await rows('contracts on offer','#sheet .mc','offer',true);
ok('nothing wider than the screen',await ev(()=>{const s=document.querySelector('#sheet');return s.scrollWidth<=s.clientWidth+1}));await shot('station');
await ev(()=>document.querySelector('#sheet .mc').scrollIntoView());await shot('offers');
await ev(()=>ACT.drop(G.missions.find(m=>m.cap).id));ok('dropping a rescue names the captain',await ev(()=>document.querySelector('#sheet').innerText.includes(G.missions.find(m=>m.cap).cap.n)));await shot('drop');
/* Names that are the same in both languages have no line. */
const miss=(await ev(()=>LANG_MISS)).filter(k=>/contract|credit|data|captain|joins|pay|prisoner/i.test(k));if(DE)ok('no German line missing',!miss.length,miss);
ok('no errors',!errs.length,errs);await b.close();process.exit(bad?1:0)})();
