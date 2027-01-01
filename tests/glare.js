/* No blinding light: turn the battle camera all the way round beside planets with thick air, rings and moons, and beside the sun. No direction may fill the screen with light.
   node tests/glare.js [name]   needs npm start in a second terminal. A picture of the brightest direction of each place goes to tests/shots/. */
const {chromium}=require('playwright'),fs=require('fs'),ONLY=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:760,height:390}}),errs=[];p.on('pageerror',e=>errs.push(e.message));
const T='node_modules/three/';await p.route('**/three.min.js',r=>r.fulfill({body:fs.readFileSync(T+'build/three.min.js'),contentType:'application/javascript'}));await p.route('**/GLTFLoader.js',r=>r.fulfill({body:fs.readFileSync(T+'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
await p.addInitScript(()=>{let now=1000,q=[],id=0;performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!=i)};window.__adv=n=>{for(let i=0;i<n;i++){now+=16;const Q=q;q=[];for(const [,f] of Q)f(now)}}});
await p.goto('http://localhost:8765/index.html');await p.click('[data-a=side][data-v="0"]');let bad=0;
const P=(t,sd,o)=>({t,a:1,r:7,moon:0,ring:0,sd,v:1,...o}),L={mist:P('desert',58,{moon:1}),mistg:P('ice',89),blue:P('gas',35,{moon:1}),rings:P('gas',30,{ring:1,moon:3})};
for(const k in L){if(ONLY&&ONLY!=k)continue;const r=await p.evaluate(pl=>{TUT=null;G.tut='';const s=cur();s.type='void';s.bs=null;s.pl[2]=pl;G.pos=2;G.fleet=[newShip('lod',0)];
  startBattle([{id:'e',cls:'int',name:'e',fa:1,hp:null,fit:null,up:{w:1,a:1,s:1,e:0},xp:2}],{title:'x',field:null});__adv(12);
  const r=R3,rn=r.rn,gl=rn.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,px=new Uint8Array(W*H*4),C=r.cam,out=[];
  const look=(az,el,d)=>{C.position.set(d*Math.cos(el)*Math.sin(az),d*Math.sin(el),d*Math.cos(el)*Math.cos(az));C.lookAt(0,0,0);C.updateMatrixWorld();rn.setRenderTarget(null);rn.render(r.sc,C);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);let n=0,c=0;for(let i=0;i<px.length;i+=148){c++;n+=Math.max(px[i],px[i+1],px[i+2])>150}return n/c};
  for(const d of [600,2400])for(const el of [.06,.5,1.1])for(let i=0;i<72;i++)out.push([+look(i/72*6.2832,el,d).toFixed(3),i*5,el,d]);out.sort((a,b)=>b[0]-a[0]);
  look(out[0][1]/57.29578,out[0][2],out[0][3]);const url=rn.domElement.toDataURL('image/jpeg',.9);return{top:out.slice(0,3),url,lit:out.filter(o=>o[0]>.5).length}},L[k]);
 fs.writeFileSync(`tests/shots/glare-${k}.jpg`,Buffer.from(r.url.split(',')[1],'base64'));const ok=r.lit==0;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',k,'directions full of light:',r.lit,'of 432, brightest (share, turn, height, distance):',JSON.stringify(r.top));await p.evaluate(()=>{BT.done=true;closeSheet()}).catch(()=>{})}
if(errs.length){bad++;console.log('errors',[...new Set(errs)].slice(0,4))}await b.close();process.exit(bad?1:0)})();
