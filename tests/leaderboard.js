/* The leaderboard, from the first days of a campaign to a place on the list, with the real worker/index.js and a database in memory.
   node tests/leaderboard.js [desktop|phone] [de]   needs no second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),{DatabaseSync}=require('node:sqlite');
const [,,DEV='desktop',LG='en']=process.argv,PH=DEV=='phone',ROOT=path.join(__dirname,'..'),N=`tests/shots/leaderboard-${DEV}-${LG}-`,T=ROOT+'/node_modules/three/';
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,v||x===undefined?'':JSON.stringify(x))};
/* What the worker uses of Cloudflare's database, on top of node's own SQLite. */
const sql=new DatabaseSync(':memory:');for(const f of ['0001_runs','0003_books'])sql.exec(fs.readFileSync(ROOT+`/migrations/${f}.sql`,'utf8'));
const DB={prepare:q=>{const s=sql.prepare(q),mk=a=>({bind:(...b)=>mk(b),first:async k=>{const r=s.get(...a)||null;return k&&r?r[k]:r},all:async()=>({results:s.all(...a)}),run:async()=>s.run(...a)});return mk([])},batch:L=>Promise.all(L.map(s=>s.all()))};
(async()=>{fs.mkdirSync(ROOT+'/tests/shots',{recursive:true});const {default:W,RULES,cleanName,forget}=await import('../worker/index.js');
let down=false;const ENV={DB,ASSETS:{fetch:async r=>{const f=path.join(ROOT,new URL(r.url).pathname);return fs.existsSync(f)?new Response(fs.readFileSync(f),{headers:{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/json'}}):new Response('no',{status:404})}}};
const srv=http.createServer(async(q,s)=>{const B=[];for await(const c of q)B.push(c);const r=down&&q.url.startsWith('/api/')?new Response('<h1>404</h1>',{status:404}):await W.fetch(new Request('http://localhost'+q.url,{method:q.method,headers:q.headers,body:B.length?Buffer.concat(B):undefined}),ENV);s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()))}).listen(0);await new Promise(f=>srv.on('listening',f));const URL0='http://localhost:'+srv.address().port;
/* ---- the service alone ---- */
const OWN={m:2000,s:3,b:0,p:9,d:4,l:1,a:0};/* a result reports what the campaign owns, here a modest one unless the test says otherwise */
const call=async(p,b,h)=>{if(p=='scores'&&b&&!('b' in b))b={b:OWN,...b};const r=await W.fetch(new Request('http://localhost/api/'+p,b?{method:'POST',headers:{'content-type':'application/json',...h},body:typeof b=='string'?b:JSON.stringify(b)}:{}),ENV);return{s:r.status,...await r.json()}};
/* Cloudflare refuses to start a Worker whose main file exports a plain value. */
{const M=await import('../worker/index.js');ok('the main file only exports what Cloudflare accepts',Object.values(M).every(v=>typeof v=='function'||v&&typeof v=='object'))}
const old=id=>sql.prepare('UPDATE runs SET start=start-? WHERE id=?').run(RULES.minTime,id),run=async(side,day=2)=>(await call('runs',{side,day})).id;
const a=await run(0);ok('a campaign gets an id',/^[0-9a-f]{32}$/.test(a));ok('too soon',(await call('scores',{id:a,day:90,name:'Ann'})).error=='soon');old(a);
await call('runs/day',{id:a,day:80});ok('an earlier day than already seen',(await call('scores',{id:a,day:60,name:'Ann'})).error=='later');
const e1=await call('scores',{id:a,day:90,name:' Ann  Lee '});ok('entered, name tidied',e1.me&&e1.me.name=='Ann Lee'&&e1.me.rank==1&&e1.me.day==90,e1);
const e2=await call('scores',{id:a,day:95,name:'Bo'});ok('a new name keeps the day',e2.me.name=='Bo'&&e2.me.day==90&&e2.sides[0].length==1,e2);
const c=await run(0);old(c);ok('absurdly early',(await call('scores',{id:c,day:RULES.minDay[0]-1,name:'Cy'})).error=='day');ok('same day: first come, first placed',(await call('scores',{id:c,day:90,name:'Cy'})).me.rank==2);
ok('unknown campaign',(await call('scores',{id:'0'.repeat(32),day:90,name:'Dee'})).error=='unknown');ok('ids stay secret',!JSON.stringify(await call('scores?n=1')).includes(a));
ok('names',['Ändré','O\'Neil-7','星の王','a_b'].every(cleanName)&&['','x','<b>hi</b>','www.spam.com','a'.repeat(21),'  ','--',7,null].every(n=>!cleanName(n)));
ok('odd requests',(await call('runs',{side:1,day:2})).s==400&&(await call('runs',{side:0,day:1.5})).s==400&&(await call('runs','{')).s==400&&(await call('runs','null')).s==400&&(await call('runs',{side:0,day:2},{'content-type':'text/plain'})).s==415&&(await call('nope',{id:a})).s==404&&(await call('runs',{x:'y'.repeat(2000)})).s==413);
ok('previews do not touch it',(await W.fetch(new Request('https://x-generals.workers.dev/api/scores'),ENV)).status==404);
ENV.LIMIT={limit:async()=>({success:false})};ok('limit',(await call('runs',{side:0,day:2})).s==429);delete ENV.LIMIT;
const rm=await call('scores/remove',{id:a});ok('removed, name gone from the database',rm.sides[0].length==1&&!sql.prepare('SELECT * FROM runs WHERE id=?').get(a).name);
for(const [s,L] of [[0,['Vela 61','Hollis 84','Nightjar 97','Okonkwo 112','Tern 131']],[2,['Mirelle 78','Sable Fox 102','Juno 118','Pike 140']],[3,['Kestrel 74','Anvil 90','Rook 93']]])for(const x of L){const [,nm,d]=x.match(/^(.*) (\d+)$/),id=await run(s);old(id);await call('scores',{id,day:+d,name:nm})}
{const x=await run(0),y=await run(0),z=await run(0),has=id=>!!sql.prepare('SELECT 1 FROM runs WHERE id=?').get(id);old(y);await call('scores',{id:y,day:200,name:'Old Hand'});for(const id of [x,y])sql.prepare('UPDATE runs SET start=start-? WHERE id=?').run(RULES.keep+1e3,id);
await W.scheduled({},ENV);ok('after a year only campaigns without an entry are forgotten',!has(x)&&has(y)&&has(z));ok('a forgotten campaign is unknown',(await call('runs/day',{id:x,day:9})).error=='unknown');await call('scores/remove',{id:y});await forget(DB);ok('and so is an old one once its entry is removed',!has(y))}
/* what a campaign owns */
const B=(m,o)=>({m,s:3,b:0,p:9,d:4,l:1,a:0,...o}),rep=(id,day,b)=>call('runs/day',{id,day,b}),why=id=>sql.prepare('SELECT bad FROM runs WHERE id=?').get(id).bad;
{const x=await run(0);old(x);const s=[await rep(x,10,B(2500)),await rep(x,20,B(3600)),await rep(x,45,B(7000,{b:2,p:17}))];ok('honest books',s.every(r=>r.s==200&&!r.bad)&&!why(x),why(x));
await rep(x,60,B(600,{s:1,p:3}));ok('a lost fleet, then an older file played again',!(await rep(x,50,B(7000))).bad&&!(await rep(x,61,B(9000,{b:2,p:17}))).bad,why(x));
ok('entered with its books',(await call('scores',{id:x,day:90,name:'Books',b:B(12000,{b:3})})).me);await call('scores/remove',{id:x});
const y=await run(0);old(y);await rep(y,20,B(2000));const j=await rep(y,21,B(900000));ok('2,000 on day 20 and 900,000 on day 21',j.bad&&/^m 900000 on day 21/.test(why(y)),why(y));await rep(y,40,B(5000));ok('no way back, and no entry',(await call('scores',{id:y,day:90,name:'Rich',b:B(5000)})).error=='books');
for(const [t,b,side] of [['bases',{b:4}],['crew',{p:99}],['research data',{d:999}],['research',{l:35}],['assimilated crew',{a:200},3],['ships',{s:50}]]){const z=await run(side||0);ok('too much: '+t,(await rep(z,30,B(3000,b))).bad)}
const z=await run(0,70);old(z);ok('first seen on a late day, as an older campaign',!(await rep(z,70,B(15000,{b:3,p:20,l:8}))).bad);ok('an invented win',(await call('scores',{id:z,day:71,name:'Zed',b:B(1e6)})).error=='books'&&!!why(z));
ok('odd books',(await rep(z,72,{m:1})).s==400&&(await rep(z,72,B(-1))).s==400&&(await rep(z,72,B('9'))).s==400&&(await rep(z,72,null)).s==400);
/* the seal */
const H='ab'.repeat(32),{seal}=await call('seal',{hash:H});ok('a seal fits its file',/^[0-9a-f]{64}$/.test(seal)&&(await call('seal/check',{hash:H,seal})).ok);ok('and no other',(await call('seal/check',{hash:'ac'.repeat(32),seal})).error=='seal'&&(await call('seal/check',{hash:H,seal:'0'.repeat(64)})).error=='seal'&&(await call('seal/check',{hash:H,seal:'x'})).error=='seal'&&(await call('seal/check',{hash:'',seal})).error=='seal'&&(await call('seal',{hash:'x'})).s==400);
const w=await run(0);old(w);ok('without a seal it does not count',(await call('seal/check',{hash:H,seal:''})).error=='seal'&&(await call('seal/check',{hash:'',seal:''})).error=='seal');ok('nor a result that does not say what the campaign owns',(await call('scores',{id:w,day:90,name:'Late',b:undefined})).error=='old');
sql.prepare('DELETE FROM runs WHERE id IN (?,?,?,?)').run(x,y,z,w)}
/* ---- the game ---- */
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await(await b.newContext({viewport:PH?{width:390,height:844}:{width:1360,height:860},deviceScaleFactor:2,hasTouch:PH,isMobile:PH,locale:LG=='de'?'de-DE':'en-US'})).newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));p.setDefaultTimeout(15000);
await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/*.googleapis.com/**',r=>r.abort());
await p.addInitScript(()=>{localStorage.setItem('lodestar-tutorial','1');window.LANG_MISS=[]});
const ev=(f,x)=>p.evaluate(f,x),till=(f,x)=>p.waitForFunction(f,x),rows=()=>sql.prepare('SELECT COUNT(*) c FROM runs').get().c,sheet=()=>ev(()=>$('#sheet').innerText);
const fits=async n=>{const o=await ev(()=>[...document.querySelectorAll('#sheet *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)||e.tagName=='BUTTON'&&e.scrollWidth>e.clientWidth+1}).map(e=>e.outerHTML.slice(0,80)));ok(n+' fits the screen',!o.length,o);await p.screenshot({path:N+n+'.png',timeout:60000})};
const n0=rows();await p.goto(URL0+'/index.html');await p.waitForTimeout(1500);await p.click('[data-a=side][data-v="2"]');await p.waitForTimeout(500);ok('nothing is sent on the first day',rows()==n0);
await ev(()=>{G.day=3;renderAll()});await till(()=>G.run&&!LB.busy);const id=await ev(()=>G.run);ok('known after the first days',rows()==n0+1&&sql.prepare('SELECT side FROM runs WHERE id=?').get(id).side==2);
await ev(()=>{G.day=12;renderAll()});await ev(()=>{G.day=70;renderAll()});await till(()=>G.runD==70);ok('reports the day now and then',sql.prepare('SELECT day FROM runs WHERE id=?').get(id).day==70);
if(PH)await p.setViewportSize({width:390,height:844});await p.click('#mnb');await p.waitForTimeout(200);await p.screenshot({path:N+'menu.png'});await p.click('[data-a=lb]');await till(()=>document.querySelectorAll('.lbl').length==3);ok('no form before the goal',!await ev(()=>!!$('#lbn')));await fits('list');await p.click('#sheet [data-a=close]');
await ev(()=>{G.day=99;ending($t('The Cradle blooms'),[$t`${G.ppl} of your brood are there to see it. The Iskari have a second home.`]);renderAll2()});await fits('won');await till(()=>G.runD==99);await p.click('[data-a=dlg][data-v="2"]');await p.waitForSelector('#lbn');await fits('ask');
await p.fill('#lbn','<img src=x>');await p.click('[data-a=lbgo]');await p.waitForSelector('.lbf .red');ok('a bad name stays in the box',await ev(()=>$('#lbn').value)=='<img src=x>');
await p.fill('#lbn','Wren K');await p.keyboard.press('Enter');await till(()=>/min/.test($('.lbf .red')?.innerText||''));await fits('soon');old(id);
await p.click('[data-a=lbgo]');await p.waitForSelector('.lbl .me');ok('on the list in second place',await ev(()=>LB.d.me.rank)==2&&/Wren K/.test(await sheet()));await fits('entered');
await p.click('#sheet [data-a=close]');await p.reload();await p.waitForTimeout(1500);await ev(()=>ACT.lb());await p.waitForSelector('.lbl .me');ok('still there after a reload',true);
await p.click('[data-a=lbdel]');await till(()=>!document.querySelector('.lbl .me'));ok('and off again',!sql.prepare('SELECT name FROM runs WHERE id=?').get(id).name&&await ev(()=>!G.lb&&!!$('#lbn')));
/* files */
await p.click('#sheet [data-a=close]');const file=async()=>{await ev(()=>{ACT.slots()});await ev(()=>ACT.slotout(SLOT));await p.waitForSelector('[data-a=dlg][data-v="2"]');const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-a=dlg][data-v="2"]')]);await ev(()=>ACT.close());return fs.readFileSync(await d.path(),'utf8')},
load=async t=>{await ev(()=>{closeSheet();ACT.slots();slotIn(1)});await p.fill('.imp',t);await p.click('[data-a=dlg][data-v="1"]');await till(()=>SLOT==1&&MODE=='none')},back=()=>ev(()=>slotTo(0)),state=()=>ev(()=>({off:!!G.off,chk:!!G.chk,run:G.run,bad:!!G.bad}));
await ev(()=>{G.end=false;delete G.endD;delete G.endB;delete G.runD;G.day=101;renderAll()});await till(()=>G.runD==101);
await ev(()=>{ACT.slots()});await ev(()=>ACT.slotout(SLOT));await p.waitForSelector('[data-a=dlg][data-v="2"]');await fits('export');await ev(()=>closeSheet());
const good=await file(),o=JSON.parse(good);ok('an exported file has a seal',/^[0-9a-f]{64}$/.test(o.seal||''));
await load(JSON.stringify(o,null,2));await till(()=>!G.chk);let st=await state();ok('unchanged it counts, however it is laid out',!st.off&&st.run==id,st);await back();
await load(JSON.stringify({...o,cr:o.cr+1}));await till(()=>!G.chk);st=await state();ok('one credit more and it does not',st.off&&!st.run,st);await ev(()=>ACT.lb());await till(()=>LB.d);await fits('changed');await ev(()=>ACT.close());
const again=await file();ok('nor does a file made from it',!JSON.parse(again).seal&&JSON.parse(again).off==1);await back();ok('the original still counts',(await state()).run==id&&!(await state()).off);
const {seal:_,...plain}=o;await load(JSON.stringify(plain));await till(()=>!G.chk);st=await state();ok('nor does a file without a seal',st.off&&!st.run,st);await back();
down=true;await load(JSON.stringify({...o,ppl:30}));await p.waitForTimeout(400);ok('without the service it is played, and checked later',(await state()).chk&&await ev(()=>MODE=='none'&&G.ppl==30));await back();await ev(()=>{LB.off=0});const loose=await file();ok('an export without the service works, without a seal',!JSON.parse(loose).seal&&JSON.parse(loose).day==101);down=false;
await ev(()=>{LB.off=0;slotTo(1)});await till(()=>!G.chk);ok('and then found out',(await state()).off);await back();
await ev(()=>{LB.off=0;G.cr=900000;G.day=112;renderAll()});await till(()=>G.bad);await ev(()=>ACT.lb());await till(()=>LB.d);await fits('rich');ok('credits typed in',/m 9\d{5}/.test(why(id)),why(id));
await ev(()=>{localStorage.removeItem(slotKey(1))});
await p.click('#sheet [data-a=close]');down=true;await ev(()=>ACT.lb());await till(()=>LB.d&&!LB.d.sides);await fits('offline');ok('without the service it says so, and shows no form',!await ev(()=>!!$('#lbn')));
if(LG=='de'){const m=await ev(()=>[...new Set(LANG_MISS)].filter(k=>/leaderboard|campaign|seal|reload|place|nick|name|Day|server|Everyone|report/i.test(k)));ok('all in German',!m.length,m)}
console.log(errs.length?errs.slice(0,5):'no page errors',bad+' failed');await b.close();srv.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
