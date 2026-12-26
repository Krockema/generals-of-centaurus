/* Shaders that Windows can translate quickly. Browsers there use Microsoft's shader compiler, which copies out every function call and every loop with a fixed count. A large shader then blocks the whole browser, all tabs, for up to minutes, and nothing of that shows on a machine without Windows.
   This plays a visit to a nebula and a battle, counts what each shader would grow to when copied out, and checks that the planet painters are translated once and one per frame.
   node tests/shaders.js [list]   needs npm start in a second terminal. list: print the size of every shader. */
const {chromium}=require('playwright'),fs=require('fs'),LIST=process.argv.includes('list');
/* For comparison, with Microsoft's compiler on a test machine: the old planet shader, size 22,000, took 132 s; 4,000 took 5 s; the ones of today, all under 1,000, take 0.2 to 0.5 s. Shaders of three.js itself are left out: their switches are not followed here, so the number says nothing. */
const LIMIT=2500;
const close=(s,i,o,c)=>{for(let n=0;i<s.length;i++){if(s[i]==o)n++;else if(s[i]==c&&!--n)return i}return s.length};
function size(src){let s=src.replace(/\/\*[^]*?\*\/|\/\/.*/g,'');const K=(s.match(/#define K (\d+)/)||[])[1];s=s.replace(/^\s*#.*$/gm,'');
 /* keep only the branch for this kind of planet */
 if(K!=null&&/if\(K==\d\)\{/.test(s))for(let m,hit=false;m=s.match(/(?:else\s*)?if\(K==(\d)\)\{/);){const a=m.index+m[0].length-1,b=close(s,a,'{','}'),me=m[1]==K,el=s.slice(b+1).match(/^\s*else\{/);hit=hit||me;let end=b+1,tail='';if(el){const c=b+el[0].length,d=close(s,c,'{','}');if(!hit)tail=s.slice(c+1,d);end=d+1}s=s.slice(0,m.index)+(me?s.slice(a+1,b):'')+tail+s.slice(end)}
 const F={},re=/\b(?:void|float|int|bool|vec\d|mat\d|\w+)\s+(\w+)\s*\(([^()]*)\)\s*\{/g;for(let m;m=re.exec(s);){const a=re.lastIndex-1,b=close(s,a,'{','}');F[m[1]]=s.slice(a+1,b);re.lastIndex=b}
 const memo={},cost=b=>{let n=0,i=0;while(i<b.length){const l=b.slice(i).match(/^for\s*\(int \w+=(-?\d+);\w+<(=?)([^;]+);/);if(l){const h=close(b,i+3,'(',')'),br=b[h+1]=='{',e=br?close(b,h+1,'{','}'):b.indexOf(';',h);const k=/^\d+$/.test(l[3])?l[3]-l[1]+(l[2]?1:0):1;n+=k*cost(b.slice(h+1,e+1));i=e+1;continue}
   const w=b.slice(i).match(/^[A-Za-z_]\w*/);if(w){n+=1+(F[w[0]]&&b[i+w[0].length]=='('?fn(w[0]):0);i+=w[0].length}else{if(/[-+*\/<>=?]/.test(b[i]))n++;i++}}return n},fn=f=>{if(memo[f]==null){memo[f]=0;memo[f]=cost(F[f])}return memo[f]};
 return F.main?fn('main'):0}
module.exports={size};if(require.main===module)(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await(await b.newContext({viewport:{width:1000,height:640}})).newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/THREE\.WebGL|GL_INVALID|shader/i.test(m.text())&&!/GPU stall|software/i.test(m.text()))errs.push(m.text().slice(0,300))});
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
/* The clock only moves when the test says so. __sh: every fragment shader handed to the browser, with the frame and the drawing surface. */
await p.addInitScript(()=>{let now=1000,q=[],id=0;performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!=i)};window.__f=0;window.__adv=n=>{for(let i=0;i<n;i++){window.__f++;now+=16;const Q=q;q=[];for(const [,f] of Q)f(now)}};
 window.__sh=[];const C=[];for(const P of [WebGL2RenderingContext.prototype,WebGLRenderingContext.prototype]){const f=P.compileShader;P.compileShader=function(s){if(this.getShaderParameter(s,this.SHADER_TYPE)==this.FRAGMENT_SHADER){let c=C.indexOf(this);if(c<0)c=C.push(this)-1;__sh.push({s:this.getShaderSource(s),f:__f,c})}return f.call(this,s)}}});
await p.goto('http://localhost:8765/index.html');await p.click('[data-a=side][data-v="0"]');await p.waitForFunction(()=>['p_lod','p_drv','p_lmp'].every(n=>GLB[n]),null,{timeout:20000,polling:100});
let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',t,x===undefined?'':JSON.stringify(x))};
/* A nebula with one planet of every kind. A click on the star chart is the first thing that needs the system view. */
const click=await p.evaluate(()=>{TUT=null;G.tut='';G.missions=[];G.prev=0;G.fleet=['lod','drv','lmp'].map(c=>newShip(c,0));const s=cur(),q=(t,sd,o)=>({t,a:sd%7,r:7,moon:1,ring:0,sd,v:1,...o});s.type='nebula';s.bs=null;s.star='M';s.pl=[q('ocean',10),q('desert',44),q('ice',22),q('lava',16),q('rock',12),q('gas',30,{ring:1}),q('desert',58)];s.fb=9;G.pos=1;setView('map');__adv(2);const n=__sh.length;flyTo(0);return{view:MC.view,painters:__sh.slice(n).filter(x=>/U1/.test(x.s)).length}});
ok('the click itself translates no planet painter',click.view=='orr'&&!click.painters,click);
await p.evaluate(()=>__adv(40));await p.evaluate(()=>{for(let i=0;i<110;i++)__adv(1)});const left=await p.evaluate(()=>{setView('sys');__adv(30);return PQ.length+PJOB.length});ok('all pictures get painted',left==0,left);
await p.evaluate(()=>{setView('orr');__adv(3);LV.osig='';__adv(3);setView('sys');LV.sig='';__adv(20)});
await p.evaluate(()=>{startBattle(['int','frg'].map((c,i)=>({id:'e'+i,cls:c,name:c,fa:1,hp:null,fit:null,up:{w:1,a:1,s:1,e:0},xp:2})),{title:'x',field:null});__adv(3);ACT.fight();__adv(30)});
const all=await p.evaluate(()=>__sh),P=all.filter(x=>/uniform int U1/.test(x.s)&&/float vn\(/.test(x.s)),name=x=>(x.s.match(/#define SHADER_NAME (\w+)/)||[,''])[1]+' '+x.s.slice(x.s.lastIndexOf('uniform',x.s.indexOf('void main'))).slice(0,70).replace(/\s+/g,' ');
const S=[...new Map(all.map(x=>[x.s,x])).values()].map(x=>[size(x.s),name(x),(x.s.match(/#define K (\d+)/)||[,''])[1]]).filter(x=>x[1].startsWith('ShaderMaterial')).sort((a,b)=>b[0]-a[0]);if(LIST)for(const x of S)console.log(...x);
const twice=l=>{const m={};for(const x of l)m[x]=(m[x]||0)+1;return Math.max(0,...Object.values(m))};
ok('every shader stays small when copied out',S.length>15&&S[0][0]<LIMIT,S.slice(0,2));
ok('the planet painters were seen',new Set(P.map(x=>x.s)).size>=10,new Set(P.map(x=>x.s)).size);
ok('each painter is translated once per drawing surface',twice(P.map(x=>x.c+x.s))==1,twice(P.map(x=>x.c+x.s)));
ok('and at most one per frame',twice(P.map(x=>x.c+'/'+x.f))==1,twice(P.map(x=>x.c+'/'+x.f)));
ok('no errors',!errs.length,[...new Set(errs)].slice(0,3));await b.close();process.exit(bad?1:0)})();
