/* Do honest campaigns stay below the limits of the leaderboard (worker/books.js)? The bot plays, reports like the game does, and the server's own check judges.
   node tests/books.js [seconds per side, 50] [seed]   Prints, for each number, how much of its limit the richest campaign used. */
const {spawn}=require('child_process'),path=require('path');const [,,SECS=50,SEED=1]=process.argv,OUT='BOOKS:';
const TWEAK=`{let g=null,L,all=[];const f=tickCrew;tickCrew=()=>{f();if(G!==g){g=G;all.push(L={fa:G.fa,r:[],max:BAL.base.max})}const l=L.r[L.r.length-1];if(!l||G.day>=l[0]+10||G.end&&!L.end&&(L.end=1))L.r.push([G.day,lbBooks()])};process.on('exit',()=>process.stdout.write('\\n${OUT}'+JSON.stringify(all)+'\\n'))}`;
const play=fa=>new Promise((ok,no)=>{let o='';const p=spawn(process.execPath,[path.join(__dirname,'campaign.js'),fa,200],{env:{...process.env,TWEAK,SECS,SEED,ORDERS:1}});p.stdout.on('data',d=>o+=d);p.stderr.pipe(process.stderr);p.on('close',()=>{const l=o.split('\n').find(l=>l.startsWith(OUT));l?ok(JSON.parse(l.slice(OUT.length))):no(new Error('side '+fa+' gave nothing'))})});
(async()=>{const {audit,BOOKS}=await import('../worker/books.js');let bad=0;
 for(const C of await Promise.all([0,2,3].map(play))){const use={};let n=0;
  for(const c of C){let run={books:null};if(c.max>BOOKS.b[4]){console.log('FAIL the game allows',c.max,'bases');bad++}
   for(const [d,b] of c.r){n++;const a=audit(run,d,b);if(a.bad){bad++;console.log('FAIL side',c.fa,a.bad)}for(const k in BOOKS){const [s,pd]=BOOKS[k];use[k]=Math.max(use[k]||0,b[k]/Math.min(BOOKS[k][4],s+pd*d))}run={books:a.books}}}
  console.log('side',C[0].fa,C.length,'campaigns',n,'reports, used of the limit:',Object.entries(use).map(([k,v])=>k+' '+Math.round(v*100)+'%').join(' '))}
 console.log(bad+' failed');process.exit(bad?1:0)})();
