/* What are the specials of one side (SPF) worth? The same enemy fleets meet your fleet with the special that side has now, with the shared one it replaces, and with none.
   node tests/skills.js 3sci|3cmd|3dst|2art|2car   side and class of the ship
   SECS=55 run time or N=150 fights, SEED=n another set, K=1 enemy strength, SK='{"ovr":[12,2,0.5,6,0.3]}' tries other numbers of BAL.sk, FLEET=sci,frg,dst,cmd another fleet, WAYS=new,old,none, JSON=1 raw counts to add up over several runs. 200 fights are good for about +-3 to 4 points.
   enemy=1 turns it round: the special belongs to the enemy, and a Concord fleet has to face it. */
const fs=require('fs'),path=require('path'),E=process.env,[,,WHO='3cmd']=process.argv;const h=fs.readFileSync(path.join(E.ROOT||path.join(__dirname,'..'),'index.html'),'utf8'),sim=h.split('//#SIM')[1].split('//#ENDSIM')[0];
new Function('WHO','E',`let sd=1;Math.random=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};`+sim+`;Object.assign(BAL.sk,JSON.parse(E.SK||'{}'));
const fa=+WHO[0],c=WHO.slice(1),own=SPF[fa][c],T0=Date.now(),A={},WAYS=(E.WAYS||'new,old,none').split(','),foe=+E.enemy;
const FL={'3sci':['sci,frg,frg,dst','sci,frg,dst,dst,cmd'],'3cmd':['sci,frg,frg,cmd','sci,frg,dst,dst,cmd'],'3dst':['sci,frg,frg,dst','sci,frg,dst,dst,cmd'],'2art':['sci,frg,frg,art','sci,frg,dst,art,cmd'],'2car':['sci,frg,frg,car','sci,frg,dst,car,cmd']},FS=E.FLEET?[E.FLEET]:FL[WHO];
const mk=(L,f,off)=>L.split(',').map((k,i)=>({id:'p'+i,cls:k,fa:f,name:k,hp:null,fit:null,up:{w:1,a:1,s:1,e:1},xp:0,sp:off&&k==c?0:1}));
for(let i=0;E.N?i<+E.N:Date.now()-T0<(+E.SECS||55)*1e3;i++){const F=FS[i%FS.length];sd=(+E.SEED||1)*1e6+i*17;let mine,foes;
 if(foe){mine=mk('lmp,drv,brk,lng,lod',0);foes=mk(F,fa);const w=power(mine)*BAL.side[0]*(+E.K||1)/power(foes);for(const s of foes)s.k=Math.sqrt(w)}
 else{const s=[0,1,2,3].filter(s=>s!=fa)[Math.floor(i/FS.length)%3];foes=genEnemy(power(mk(F,fa))*(BAL.side[fa]||1)*(+E.K||1),5,false,s,0,fa)}
 for(const w of WAYS){if(w=='new')SPF[fa][c]=own;else delete SPF[fa][c];
  sd=(+E.SEED||1)*1e6+i*17+5;const B=foe?mkBattle(mine,mk(F,fa,w=='none').map((s,j)=>({...s,k:foes[j].k})),'line','line',null):mkBattle(mk(F,fa,w=='none'),foes,'line','line',null);B.auto=1;while(!B.over&&B.t<300)step(B,.08);
  const o=A[w]=A[w]||{n:0,w:0,l:0,t:0,u:0,h:0},M=B.u.filter(u=>!u.side&&u.cls!='ftr');o.n++;o.w+=B.over=='win'?1:0;o.l+=M.filter(u=>!u.alive).length;o.h+=M.reduce((a,u)=>a+(u.alive?u.hp/u.maxHp:0),0)/M.length;o.t+=B.t;o.u+=B.u.filter(u=>u.side==(foe?1:0)&&u.cls==c&&!u.spR).length}}
if(E.JSON)console.log(JSON.stringify(A));else for(const w of WAYS){const o=A[w];console.log(WHO+(foe?' as enemy ':' ')+w.padEnd(5)+' your wins '+Math.round(100*o.w/o.n)+'%  hull left '+Math.round(100*o.h/o.n)+'%  lost '+(o.l/o.n).toFixed(2)+'  fired '+(o.u/o.n).toFixed(2)+'  '+Math.round(o.t/o.n)+' s  n '+o.n)}`)(WHO,E);
