/* Draws the game's icon in every size: the fleet symbol of the star chart, on night blue.
   node icons/build.js   writes icon.svg, the PNGs beside it and favicon.ico. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),D=__dirname+'/';
const LEAD='M12 2l4 10-4-2-4 2z',WING='M5 12l3 8-3-1.5L2 20zM19 12l3 8-3-1.5-3 1.5z'; /* IC.fleet in index.html */
const LEAD16='M12 1l4.8 12.6L12 11l-4.8 2.6z',WING16='M5.2 11l4.2 10.8-4.2-2.2L1 21.8zM18.8 11L23 21.8l-4.2-2.2-4.2 2.2z'; /* the same, bolder, for the browser tab */
/* r: rounded corners (0 where the phone cuts the shape itself), k: size of the ships, ring: the chart's marker ring, too fine for a browser tab */
const svg=({r=0,k,ring=0})=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="g" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#2b3f86"/><stop offset=".55" stop-color="#121a45"/><stop offset="1" stop-color="#070a20"/></radialGradient></defs>
<rect width="512" height="512" rx="${r}" fill="url(#g)"/>
${ring?`<g fill="none" stroke="#8fe6ff"><circle cx="256" cy="256" r="${ring}" stroke-width="${ring*.055}"/><circle cx="256" cy="256" r="${ring*1.14}" stroke-width="${ring*.07}" stroke-dasharray="${ring*.022} ${(ring*1.14*2*Math.PI/72-ring*.022).toFixed(3)}" opacity=".75"/></g>
`:''}<g transform="translate(256 ${ring?250:256}) scale(${k}) translate(-12 -${ring?11:11.4})"><path fill="#fff" d="${ring?LEAD:LEAD16}"/><path fill="#8fe6ff" d="${ring?WING:WING16}"/></g>
</svg>
`;
const TAB=svg({r:112,k:20.5}),BIG=svg({r:112,k:12.6,ring:186}),FULL=svg({k:12.6,ring:186}),SAFE=svg({k:11,ring:162}); /* SAFE: Android may cut away all but the middle 80% */
(async()=>{fs.writeFileSync(D+'icon.svg',TAB);const b=await chromium.launch(),p=await b.newPage();
const png=async(s,n)=>{await p.setViewportSize({width:n,height:n});await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>`+s);return p.screenshot({omitBackground:true})};
for(const [f,s,n] of [['icon-192',BIG,192],['icon-512',BIG,512],['icon-cut-512',SAFE,512],['apple-touch-icon',FULL,180]])fs.writeFileSync(D+f+'.png',await png(s,n));
/* favicon.ico: a small header, then the PNGs as they are */
const I=[];for(const n of [16,32,48])I.push([n,await png(TAB,n)]);
const H=Buffer.alloc(6+16*I.length);H.writeUInt16LE(1,2);H.writeUInt16LE(I.length,4);let at=H.length;
I.forEach(([n,d],i)=>{const o=6+16*i;H[o]=H[o+1]=n;H.writeUInt16LE(1,o+4);H.writeUInt16LE(32,o+6);H.writeUInt32LE(d.length,o+8);H.writeUInt32LE(at,o+12);at+=d.length});
fs.writeFileSync(path.join(D,'../favicon.ico'),Buffer.concat([H,...I.map(x=>x[1])]));await b.close()})();
