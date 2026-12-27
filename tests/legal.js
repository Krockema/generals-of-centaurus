/* Impressum and privacy notice: nothing left to fill in, published, linked from the game, readable without scripts.
   node tests/legal.js [phone]   needs npm start in a second terminal. Pictures go to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs');const PH=process.argv[2]=='phone',N=`tests/shots/legal-${PH?'phone':'desktop'}-`,URL0='http://localhost:8765/',PAGES=['impressum','privacy'];
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,v||x===undefined?'':JSON.stringify(x))};
(async()=>{fs.mkdirSync('tests/shots',{recursive:true});const pub=fs.readFileSync('.assetsignore','utf8').split('\n');
for(const f of ['impressum.html','privacy.html','legal.css'])ok(f+' is published',pub.includes('!/'+f));
for(const f of PAGES)ok(f+' has nothing left to fill in',!fs.readFileSync(f+'.html','utf8').includes('class="todo"'));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),o={viewport:PH?{width:390,height:844}:{width:1360,height:860},deviceScaleFactor:2,hasTouch:PH,isMobile:PH};
/* the pages alone, with scripts off */
const q=await(await b.newContext({...o,javaScriptEnabled:false})).newPage();
for(const f of PAGES){const r=await q.goto(URL0+f+'.html');ok(f+' opens without scripts',r.ok());
 const w=await q.locator('body').evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);ok(f+' fits the screen',w[0]<=w[1],w);
 const h=await q.locator('section').evaluateAll(S=>S.map(s=>s.querySelectorAll('h2').length));ok(f+' has the same parts in both languages',h.length==2&&h[0]==h[1],h);
 for(const a of await q.locator('a').evaluateAll(A=>A.map(a=>a.href)))if(a.startsWith(URL0)&&a!=URL0)ok(f+' links to '+a.slice(URL0.length),(await q.request.get(a)).ok());
 await q.screenshot({path:N+f+'.png',fullPage:true})}
/* the links in the game */
for(const [lang,hash,word] of [['de-DE','','Datenschutz'],['en-US','#en','Privacy']]){const p=await(await b.newContext({...o,locale:lang})).newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));await p.goto(URL0+'index.html');await p.waitForSelector('#sheet .lgl');
 const links=async(n,sel)=>{const L=await p.locator(sel+' .lgl a').evaluateAll(A=>A.map(a=>[a.innerText,a.getAttribute('href'),a.getClientRects().length>0&&a.getBoundingClientRect().right<=innerWidth]));ok(`${lang} ${n}`,JSON.stringify(L)==JSON.stringify([['Impressum','impressum.html'+hash,true],[word,'privacy.html'+hash,true]]),L);await p.locator(sel+' .lgl').scrollIntoViewIfNeeded();await p.screenshot({path:N+lang.slice(0,2)+'-'+n+'.png',timeout:60000})};
 await links('sides','#sheet');await p.evaluate(()=>{ACT.side(0);TUT=null;G.tut='';$('#tut').hidden=true;renderAll()});await p.click('#mnb');await links('menu','#menu');
 await p.click('#menu [data-a=credits]');await links('about','#sheet');await p.click('#sheet [data-a=close]');await p.evaluate(()=>ACT.lb());await p.waitForFunction(()=>LB.d);await links('leaderboard','#sheet');
 ok(lang+' no page errors',!errs.length,errs);await p.close()}
console.log(bad+' failed');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
