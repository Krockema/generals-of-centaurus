/* Star chart: a selected system glides to the middle of the free part of the screen, without a jump, and the whole chart can still be seen.
   node tests/chart.js [phone]   needs npm start in a second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs'),PH=process.argv.includes('phone'),N=`tests/shots/chart-${PH?'phone':'desktop'}-`;
(async()=>{fs.mkdirSync('tests/shots',{recursive:true});const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),bad=[],errs=[];
const open=async calm=>{const p=await(await b.newContext({viewport:PH?{width:390,height:844}:{width:1360,height:860},deviceScaleFactor:+process.env.DPR||1,hasTouch:PH,isMobile:PH,reducedMotion:calm?'reduce':'no-preference'})).newPage();p.on('pageerror',e=>errs.push(String(e)));
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/*.googleapis.com/**',r=>r.abort());
/* The clock only moves when the test says so. */
await p.addInitScript(()=>{let now=1000,q=[],id=0;performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!=i)};window.__adv=(ms,dt)=>{dt=dt||50;const e=now+ms;while(now<e){now+=dt;const r=q;q=[];for(const[,f]of r)f(now)}}});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);
await p.evaluate(()=>{ACT.side(0);TUT=null;G.tut='';document.querySelector('#tut').hidden=true;G.fuel=99;renderAll();
 /* how far the selected system is from the middle, in pixels */
 window.off=()=>Math.hypot(MP[G.sel][0]-MAPT.cx,MP[G.sel][1]-MAPT.cy);
 window.watch=(ms)=>{const P=[];for(let t=0;t<ms;t+=16){const m=JSON.parse(JSON.stringify(MP));__adv(16,16);P.push(Math.max(...Object.keys(m).map(i=>Math.hypot(MP[i][0]-m[i][0],MP[i][1]-m[i][1]))))}return Math.round(Math.max(...P))}});return p};
const ok=(t,v,x)=>{if(!v)bad.push(t);console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))};
const p=await open(false),ev=(f,a)=>p.evaluate(f,a),shot=n=>p.screenshot({path:N+n+'.png'});
/* press a star the way a player does */
const press=async far=>{const q=await ev(far=>{const c=document.querySelector('#map'),r=c.getBoundingClientRect(),L=G.sys.filter(s=>s.known&&s.id!=G.sel).map(s=>({id:s.id,x:r.left+MP[s.id][0],y:r.top+MP[s.id][1],d:Math.hypot(MP[s.id][0]-MAPT.cx,MP[s.id][1]-MAPT.cy)})).filter(q=>document.elementFromPoint(q.x,q.y)===c).sort((a,b)=>b.d-a.d);return L[far?0:L.length-1]},far);await p.mouse.click(q.x,q.y);return q};
ok('home is in the middle from the start',await ev(()=>off())<1);await shot('start');
const a=await press(true);ok('nothing jumps at the click',await ev(()=>off())>a.d-3,[Math.round(a.d),Math.round(await ev(()=>off()))]);
const m=await ev(()=>watch(320));await shot('halfway');const m2=Math.max(m,await ev(()=>watch(400)));ok('small steps on the way',m2<a.d*.09+8,{px:m2,way:Math.round(a.d)});ok('and it ends in the middle',await ev(()=>off())<1&&await ev(i=>G.sel==i&&!MC.gl,a.id));await shot('selected');
/* change of mind on the way */
await press(true);await ev(()=>__adv(200,16));const c=await press(false);ok('a second click on the way counts',await ev(i=>{const d=off();__adv(16,16);const e=Math.abs(off()-d);__adv(700,16);return G.sel==i&&e<20&&off()<1},c.id));
ok('turning keeps it in the middle',await ev(()=>{MC.az+=.9;MC.el=.9;drawMap();return off()<1}));
ok('zooming keeps it in the middle',await ev(()=>{ACT.mapz('1.25');ACT.mapz('1.25');drawMap();return off()<1}));
ok('reset shows the whole chart',await ev(()=>{G.sys.forEach(s=>s.known=true);ACT.mapz('0');drawMap();__adv(800,16);const c=document.querySelector('#map').getBoundingClientRect();return MC.zoom==1&&MC.az==0&&Object.values(MP).every(q=>q[0]>0&&q[0]<c.width&&q[1]>0&&q[1]<c.height)}));await shot('whole');
ok('zooming in goes back to the selection',await ev(()=>{ACT.mapz('1.25');drawMap();__adv(800,16);return off()<1&&!MC.all}));
ok('zooming far out shows the whole chart',await ev(()=>{for(let i=0;i<9;i++){ACT.mapz('0.8');drawMap()}__adv(800,16);return MC.all&&MC.zoom==1}));
ok('pressing the selected star again centres it',await(async()=>{const q=await ev(()=>{const r=document.querySelector('#map').getBoundingClientRect();return[r.left+MP[G.sel][0],r.top+MP[G.sel][1]]});await p.mouse.click(...q);return ev(()=>{__adv(800,16);return off()<1})})());
ok('a jump ends with the fleet in the middle',await ev(()=>{G.sel=cur().links[0];renderAll();ACT.jump();__adv(1600,16);return !ANIM&&off()<1}));
ok('no frame is asked for once it rests',await ev(()=>!MC.raf&&!MC.gl));
const q=await open(true);ok('reduced motion goes there at once',await q.evaluate(()=>{G.sel=cur().links[0];renderAll();return off()<1}));
ok('no errors',!errs.length,errs);await b.close();process.exit(bad.length?1:0)})();
