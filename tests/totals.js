/* Totals over all players: what the game reports, what worker/stats.js counts, and that a made-up report does little harm.
   node tests/totals.js   needs nothing else running: the game and the server code both run in here. Picture: tests/shots/totals.png */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{DatabaseSync}=require('node:sqlite');
const H='https://generals-of-centaurus.app',MIME={'.html':'text/html','.js':'application/javascript','.json':'application/json','.woff2':'font/woff2'};
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))};
/* As much of Cloudflare's D1 as worker/stats.js uses. */
const d1=()=>{const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('migrations').sort())db.exec(fs.readFileSync('migrations/'+f,'utf8'));
 const st=(q,a=[])=>({bind:(...a)=>st(q,a),first:async k=>{const r=db.prepare(q).get(...a);return r?k?r[k]:r:null},all:async()=>({results:db.prepare(q).all(...a)}),run:async()=>void db.prepare(q).run(...a)});
 return{db,prepare:q=>st(q),batch:async L=>{for(const s of L)await s.run()}}};
(async()=>{const {stats,clean,network}=await import('../worker/stats.js'),DB=d1(),env={DB},day=()=>({...DB.db.prepare('SELECT * FROM stat_day ORDER BY day DESC').get()});
const post=(o,{ip='1.2.3.4',ua='a',origin=H}={})=>stats(new Request(H+'/api/stats',{method:'POST',body:typeof o=='string'?o:JSON.stringify(o),headers:{origin,'user-agent':ua,'cf-connecting-ip':ip}}),env).then(r=>r.status);
/* the server */
const R={seconds:600,battles:3,kills:12,lost:1};
await post(R);await post(R);await post(R,{ua:'b'});await post(R,{ip:'5.6.7.8'});let d=day();ok('two reports of one player, two others: three players',d.players==3&&d.reports==4&&d.kills==48&&d.lost==4&&d.battles==12&&d.seconds==2400,d);
ok('nothing in the database shows an address or a browser',!/1\.2\.3|5\.6\.7/.test(JSON.stringify(DB.db.prepare('SELECT * FROM stat_seen').all())));
ok('reports from other sites are refused, previews count and show nothing',await post(R,{origin:'https://evil.test'})==403&&await stats(new Request('https://x.workers.dev/api/stats',{method:'POST',body:JSON.stringify(R)}),env)===null&&await stats(new Request('https://x.workers.dev/stats'),env)===null);
ok('nonsense is refused',(await Promise.all(['x','null','[]','{}',{...R,kills:-1},{...R,kills:1.5},{...R,lost:'9'},{...R,pad:'x'.repeat(400)}].map(o=>post(o)))).every(s=>s==400));
const c=clean('{"seconds":1e9,"battles":1e9,"kills":1e9,"lost":1e9}');ok('absurd numbers are cut',c.seconds==900&&c.battles==60&&c.kills==1200&&c.lost==480,c);
for(let i=0;i<40;i++)await post(R,{ip:'9.9.9.9',ua:'bot'+i});ok('twenty players at most behind one address',day().players==23,day().players);
for(let i=0;i<120;i++)await post(R,{ip:'7.7.7.7'});ok('sixteen hours a day at most for one player',DB.db.prepare('SELECT max(seconds) AS s FROM stat_seen').get().s==57600);
ok('one household is one IPv6 network',network('2a02:810:0:1::5')==network('2A02:0810:0000:0001:aaaa:bbbb:cccc:dddd')&&network('2a02:810:0:2::5')!=network('2a02:810:0:1::5'));
DB.db.exec("UPDATE stat_day SET day='2027-01-01';UPDATE stat_seen SET day='2027-01-01';UPDATE stat_salt SET day='2027-01-01'");const RD=Date,at=RD.parse('2027-01-02T10:00:00Z');globalThis.Date=class extends RD{constructor(...a){super(...(a.length?a:[at]))}};await post(R);globalThis.Date=RD;
ok('the next day the player counts again, and the old hashes are gone',day().players==1&&day().day=='2027-01-02'&&DB.db.prepare('SELECT count(*) AS n FROM stat_seen').get().n==1&&DB.db.prepare('SELECT count(*) AS n FROM stat_salt').get().n==1);
const get=q=>stats(new Request(H+'/stats'+q),env).then(r=>r.text());ok('the page picks days',/2027-01-01 to 2027-01-02/.test(await get(''))&&!/2027-01-01/.test(await get('?from=2027-01-02'))&&/Nothing counted/.test(await get('?from=2028-01-01')));ok('other paths are left to others',await stats(new Request(H+'/api/scores'),env)===null);
/* the game */
DB.db.exec('DELETE FROM stat_day;DELETE FROM stat_seen');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),cx=await b.newContext({viewport:{width:1360,height:860},deviceScaleFactor:+process.env.DPR||1}),p=await cx.newPage(),errs=[],sent=[];p.on('pageerror',e=>errs.push(String(e)));
const serve=async r=>{const q=r.request(),u=new URL(q.url());
 if(u.pathname=='/api/stats'||u.pathname=='/stats'){if(q.method()=='POST')sent.push(JSON.parse(q.postData()));const a=await stats(new Request(q.url(),{method:q.method(),body:q.postData()||undefined,headers:{origin:u.origin,'user-agent':'x','cf-connecting-ip':'1.1.1.1'}}),env);return r.fulfill({status:a.status,contentType:'text/html',body:await a.text()})}
 const n=u.pathname.split('/').pop(),f=u.host.endsWith('centaurus.app')||u.host=='localhost'?'.'+(u.pathname=='/'?'/index.html':u.pathname):n=='three.min.js'?'node_modules/three/build/'+n:n=='GLTFLoader.js'?'node_modules/three/examples/js/loaders/'+n:'';
 return f&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:MIME[path.extname(f)]||'application/octet-stream'}):r.abort()};
await cx.route('**/*',serve);/* Only the clock matters here, so no pictures are drawn. */await cx.addInitScript(()=>Object.defineProperty(window,'requestAnimationFrame',{value:()=>0,writable:false}));await p.clock.install();
const ev=(f,a)=>p.evaluate(f,a),go=ms=>p.clock.runFor(ms),fight=k=>ev(k=>{TUT=null;G.tut='';closeSheet();G.fleet=['lod','lng','brk'].map(c=>newShip(c,0));G.ppl=60;startBattle([1,2].map(i=>({id:'e'+i,cls:'frg',fa:1,name:'x',hp:null,fit:stockOf('frg',1).slice(),up:{w:0,a:0,s:0,e:0},xp:0})),{title:'Test',onWin(){},...(k?{sim:{}}:{})})},k);
await p.goto(H+'/');await go(2000);await p.mouse.move(300,300);await go(40000);ok('a glance is not reported',!sent.length);await p.mouse.move(400,300);await go(25000);ok('after a minute the player counts',sent.length==1&&sent[0].seconds>=60&&sent[0].seconds<=70,sent);
await go(6e5);ok('an open window nobody touches adds nothing',sent.length==1);
const real=()=>p.evaluate(()=>{BT.B.u.filter(u=>u.side&&!STN(u.cls)).forEach(u=>u.alive=false);const m=BT.B.u.find(u=>u.side===0);const R=Math.random;Math.random=()=>.9999;m.alive=false;BT.B.over='win';BT.done=true;finishBattle();Math.random=R;const L=G.fleet.length;return L});
await fight();const left=await real();await ev(()=>ACT.endbattle());for(let i=0;i<13;i++){await p.mouse.move(300+i,300);await go(50000)}
ok('a real battle is reported: two destroyed, one lost',left==2&&sent.length==2&&sent[1].battles==1&&sent[1].kills==2&&sent[1].lost==1&&sent[1].seconds>=600,sent[1]);
await ev(()=>{const e=[1].map(i=>({id:'e'+i,cls:'frg',fa:1,name:'x',hp:null,fit:stockOf('frg',1).slice(),up:{w:0,a:0,s:0,e:0},xp:0}));ACT.sim();SIM.a=simCopyOf(G.fleet);SIM.b=simCopyOf(G.fleet);ACT.simgo();BT.B.u.filter(u=>u.side).forEach(u=>u.alive=false);BT.B.over='win';finishBattle();ACT.simdone()});
await p.mouse.move(310,310);await go(30000);await ev(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(200);ok('closing the window sends the rest, and the simulator does not count',sent.length==3&&!sent[2].battles&&!sent[2].kills&&sent[2].seconds>=30,sent[2]);
await go(12e5);ok('a hidden window adds nothing',sent.length==3);d=day();ok('the server counted one player and the battle',d.players==1&&d.battles==1&&d.kills==2&&d.lost==1&&d.reports==3,d);
ok('nothing is kept in the browser for it',await ev(()=>!Object.keys(localStorage).some(k=>/stat|told|play|visit/i.test(k))&&!document.cookie));
const n=sent.length,q=await cx.newPage();await q.clock.install();await q.goto('http://localhost/');await q.mouse.move(9,9);await q.clock.runFor(1e5);ok('other addresses report nothing',sent.length==n);
const s=await cx.newPage();await s.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));await s.clock.install();await s.goto(H+'/');await s.mouse.move(9,9);await s.clock.runFor(1e5);ok('nor do browsers that ask not to be tracked',sent.length==n);
/* the page, with a week of made-up numbers */
DB.db.exec('DELETE FROM stat_day');[[14,31,96,410,22],[22,58,171,790,51],[41,103,322,1502,96],[37,88,290,1377,80],[26,61,188,850,47]].forEach(([p,h,b,k,l],i)=>DB.db.prepare('INSERT INTO stat_day VALUES(?,?,?,?,?,?,?)').run(`2027-01-0${i+1}`,p*6,p,h*3600,b,k,l));
await s.goto(H+'/stats');fs.mkdirSync('tests/shots',{recursive:true});await s.screenshot({path:'tests/shots/totals.png',fullPage:true});ok('the page adds up',await s.evaluate(()=>/4,929\s*enemy ships destroyed[^]*296\s*own ships lost[^]*341\s*hours[^]*41–140\s*players/.test(document.body.innerText)));
for(const w of [360]){await s.setViewportSize({width:w,height:800});ok('and fits a phone',await s.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await s.screenshot({path:'tests/shots/totals-phone.png',fullPage:true})}
console.log(errs.length?errs.slice(0,5):'no page errors',bad+' failed');await b.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
