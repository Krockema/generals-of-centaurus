/* What a new player sees while the ship models load: outlines and a note, then the real ships, without a wrong ship in between. A file that never comes falls back to the simple shapes.
   node tests/loading.js [phone]    needs npm start in a second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs');const PH=process.argv[2]=='phone',N=`tests/shots/loading-${PH?'phone':'desktop'}-`;
(async()=>{fs.mkdirSync('tests/shots',{recursive:true});const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await(await b.newContext({viewport:PH?{width:390,height:844}:{width:1280,height:760},hasTouch:PH})).newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
/* files are held back until let(name) */
const held={},asked=[],free=new Set(),send=(r,f)=>f=='r_frg'?r.abort():r.fulfill({body:fs.readFileSync('models/'+f+'.json'),contentType:'application/json'});let all=false;
await p.route('**/models/*.json',r=>{const f=r.request().url().split('/').pop().slice(0,-5);asked.push(f);if(all||free.has(f))send(r,f);else held[f]=r});
const let_=async f=>{free.add(f);if(held[f]){await send(held[f],f);delete held[f]}};
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))},ev=(f,a)=>p.evaluate(f,a),till=(f,a)=>p.waitForFunction(f,a,{timeout:20000}).then(()=>true,()=>false),shot=n=>p.screenshot({path:N+n+'.png'});
await p.goto('http://localhost:8765/index.html');
ok('all three sides say that their ship is loading',await till(()=>document.querySelectorAll('canvas.mv.wait').length==3));ok('their ships are asked for first',['p_lod','i_cmd','f_cmd'].every(f=>asked.slice(0,3).includes(f)),asked);await shot('sides');
await let_('i_cmd');ok('a ship that has arrived shows at once',await till(()=>!document.querySelector('canvas.mv[data-f="2"]').classList.contains('wait')&&document.querySelectorAll('canvas.mv.wait').length==2));
await p.click('[data-a=side][data-v="0"]');await ev(()=>{TUT=null;G.tut='';setView('sys')});
ok('the fleet view shows outlines and says how many are missing',await till(()=>waits(LV.root).size==3&&/3 models/.test(document.querySelector('#ldp').innerText)));ok('no picture of a wrong ship in the bar',await ev(()=>document.querySelectorAll('#sFleet .shot:not([src])').length==2));await p.waitForTimeout(400);await shot('fleet');
await let_('p_lmp');ok('one arrives, two to go',await till(()=>/2 models/.test(document.querySelector('#ldp').innerText)));
await ev(()=>startBattle(['frg','int'].map((c,i)=>({id:'e'+i,cls:c,name:c,fa:1,hp:null,fit:null,up:{w:0,a:0,s:0,e:0},xp:0})),{title:'Raiders',field:null}));
const nw=()=>ev(()=>[...R3.meshes.values()].filter(m=>m.userData.wait).length);ok('outlines in battle too',await till(()=>R3.meshes.size==4&&[...R3.meshes.values()].filter(m=>m.userData.wait).length==3));await p.waitForTimeout(400);await shot('battle');
ok('the note covers no button',await ev(()=>{const q=document.querySelector('#ldp').getBoundingClientRect();return q.left>=0&&q.right<=innerWidth&&![...document.querySelectorAll('#sheet button')].some(b=>{const r=b.getBoundingClientRect();return r.width&&r.left<q.right&&r.right>q.left&&r.top<q.bottom&&r.bottom>q.top})}));
await let_('p_drv');ok('a ship that arrives takes its place in the running battle',await till(()=>[...R3.meshes.values()].filter(m=>m.userData.wait).length==2));
ok('a battle can start and lose a ship while models are missing',await ev(async()=>{ACT.fight();const u=BT.B.u.find(u=>u.side&&u.cls=='int');u.alive=false;u.hp=0;await new Promise(r=>setTimeout(r,900));return !R3.meshes.has(u.id)}));
all=true;for(const f of Object.keys(held))await let_(f);
ok('a missing file ends in a simple ship, not an endless outline',await till(()=>GOFF.r_frg&&![...R3.meshes.values()].some(m=>m.userData.wait)));ok('the note is gone',await till(()=>document.querySelector('#ldp').hidden));
ok('everything else arrives',await till(()=>GLBF.every(s=>Object.values(s).every(n=>GLB[n]||GOFF[n]))));ok('each file is asked for once, the missing one twice',asked.every(f=>asked.filter(x=>x==f).length==(f=='r_frg'?2:1)));
await ev(()=>{BT.done=true;BT.next=null;ACT.endbattle();setView('sys');renderAll()});ok('the fleet view has only real ships',await till(()=>waits(LV.root).size==0&&document.querySelectorAll('#sFleet .shot[src]').length==2));await p.waitForTimeout(300);await shot('done');
console.log(bad?bad+' FAILED':'all fine','| page errors',errs.length,errs.slice(0,3));await b.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.log(e.message);process.exit(1)});
