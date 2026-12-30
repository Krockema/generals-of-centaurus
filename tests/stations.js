/* How hard is each kind of raider station? Plays sensible fleets on autopilot against every plan and twist, on the rocks the game would put there.
   node tests/stations.js [race 0|2|3 or all] [plain|twin|wall|mines|dock|late|storm|prize or all]
   SECS=55 run time, HIRE=1 brings hired raiders, K=1.2 scales every garrison, OWN=1 how strong your fleet counts (otherwise BAL.assault), STAGE=0|1 only outposts or only dens. */
const fs=require('fs'),path=require('path'),sim=fs.readFileSync(path.join(process.env.ROOT||path.join(__dirname,'..'),'index.html'),'utf8').split('//#SIM')[1].split('//#ENDSIM')[0];
const [,,RA='all',PL='all']=process.argv,E=process.env;
new Function('process','RA','PL','E',sim+`;const mkf=(a,fa,l,xp)=>a.map((c,i)=>({id:'p'+i,cls:c,fa,name:c,hp:null,fit:null,up:{w:l,a:l,s:l,e:0},xp}));
const F2={0:['lmp','drv','brk'],2:['frg','frg','sci'],3:['frg','frg','sci']},F6={0:['lmp','drv','brk','drv','lod'],2:['sci','cmd','frg','frg','dst'],3:['frg','frg','sci','cmd','dst']};
const ST=[['outpost',3,50,1,3,F2],['den',5,90,1,5,F6]].filter((s,i)=>E.STAGE==null||+E.STAGE==i),K=['plain',...PLANS,...TWISTS].filter(k=>PL=='all'||k==PL),R_=RA=='all'?[0,2,3]:[+RA],MOD=['guns','patrol','yard','lab','depot'],A={},T0=Date.now();
while(Date.now()-T0<(+E.SECS||55)*1e3)for(const [kind,d,day,l,xp,FL] of ST)for(const fa of R_)for(const k of K){if(Date.now()-T0>(+E.SECS||55)*1e3)break;
 const mine=mkf(FL[fa],fa,l,xp),own=power(mine),b=foePow(kind,d,day,own*(+E.OWN||BAL.assault[fa]))*(+E.K||1),pl=PLANS.includes(k)?{plan:k}:TWISTS.includes(k)?{twist:k}:{},a=pick(MOD);
 pl.mods=k=='dock'?['yard',pick(['guns','patrol'])]:kind=='den'||k=='twin'?[pick(['guns','patrol']),pick(['yard','lab','depot'])]:[a];
 const foes=garrison(kind,b,d,1,null,null,null,fa,pl),seed=RI(1,1e6),f=siteField({s:seed,n:[2,2]},foes,seed);
 if(E.HIRE)mine.push(...genEnemy(power(mine)*BAL.base.hire.str,d,false,1,3).map((s,i)=>({...s,id:'ally'+i,ally:1})));
 const B=mkBattle(mine,foes,'line','line',f);B.auto=1;while(!B.over&&B.t<400)step(B,.1);const o=A[kind+'|'+fa+'|'+k]=A[kind+'|'+fa+'|'+k]||{n:0,w:0,l:0,T:[],to:0,p:0,m:0,c:0,rt:0};o.n++;o.w+=B.over=='win';o.rt+=power(foes)/own;o.to+=!B.over;o.T.push(B.t);o.l+=B.u.filter(u=>!u.side&&!u.alive&&u.cls!='ftr'&&!MATE(u)).length;if(B.over=='win'){o.p+=B.prize||0;const M=B.u.filter(u=>u.cls=='stm'&&u.side);o.m+=M.length;o.c+=M.filter(u=>u.cap).length}}
for(const k in A){const o=A[k],[a,b,c]=k.split('|');o.T.sort((x,y)=>x-y);console.log(a.padEnd(8),FAC[b].n.padEnd(8),c.padEnd(6),'win',String(Math.round(o.w/o.n*100)).padStart(3)+'% (+-'+Math.round(100*Math.sqrt(Math.max(.02,o.w/o.n*(1-o.w/o.n))/o.n))+')','lost',(o.l/o.n).toFixed(1),'sec',Math.round(o.T[o.T.length>>1]),'no end',o.to,'strength',(o.rt/o.n).toFixed(2),'modules kept',o.m?Math.round(o.c/o.m*100)+'%':'-',c=='prize'?'treasure '+Math.round(o.p/Math.max(1,o.w)*100)+'%':'','n',o.n)}`)(process,RA,PL,E);
