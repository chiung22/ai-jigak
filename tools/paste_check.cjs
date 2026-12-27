// 붙여 넣은 글에서 가게를 얼마나 찾는지 잰다. GenRank에 저장된 AI 문장을 넣고, 찾은 자리가 실제 가게에서 150m 안이면 맞은 것으로 센다.
// '목록 없음'은 이 앱이 이미 아는 AI 추천 목록을 빼고 잰 값이다. node tools/paste_check.cjs
const fs=require('fs'),z=require('zlib');global.window={};eval(fs.readFileSync('paste.js','utf8'));const J=window.jigakPaste,T=k=>{const r=[];for(const d of['map','names'])try{const o=JSON.parse(z.gunzipSync(fs.readFileSync(`site/${d}/${k}.gz`)));r.push(...(d=='map'?o.s:o))}catch{}return r};
const D=(a,b,c,d)=>Math.hypot((b-d)*111320*Math.cos(a*Math.PI/180),(a-c)*110950),S=JSON.parse(fs.readFileSync('site/shops.json')).s,L=JSON.parse(fs.readFileSync('data/late.json')).areas;
const NG=process.env.V;let R={};const inc=(k,n=1)=>R[k]=(R[k]||0)+n,ex={};
for(const o of L){const P=[o.lat,o.lng],near=[];for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)for(const x of T(`${Math.floor(P[0]/.02)+i}_${Math.floor(P[1]/.025)+j}`)){const d=D(...P,x[2]/1e5,x[3]/1e5);if(d<2500)near.push([x[0],x[1],x[2]/1e5,x[3]/1e5,0,d])}
 const ai=S.map(x=>[x[0],x[1],x[2],x[3],x[4],D(...P,x[2],x[3])]).filter(x=>x[5]<2500);
 for(const[tag,bk]of[['목록 있음',J.book([...ai,...near],o.st)],['목록 없음',J.book(near,o.st)]])for(const p of o.p){if(!p[7]||p[5]>2300)continue;const X=o.lat+p[3]/110950,Y=o.lng+p[2]/(111320*Math.cos(o.lat*Math.PI/180)),r=J.find(p[7][1],bk);inc(tag+' 전체');const good=r.some(f=>f.shop&&D(X,Y,f.shop[2],f.shop[3])<150);inc(tag+' 찾음',good);const bad=r.filter(f=>f.shop&&D(X,Y,f.shop[2],f.shop[3])>=150);inc(tag+' 딴 곳',bad.length>0);
  if(!good)(ex[tag+' 놓침']??=[]).push(p[0]+' ← '+p[7][1].slice(0,46));for(const b of bad)(ex[tag+' 딴 곳']??=[]).push(p[0]+' → '+b.shop[0]+(b.shop[4]?'(AI)':''));
  for(const f of[`1. **${p[0]}** – 분위기 좋은 곳이에요`,`- ${p[0]}: 웨이팅이 있어요`]){inc(tag+' 목록꼴 전체');inc(tag+' 목록꼴 찾음',J.find(f,bk).some(f=>f.shop&&D(X,Y,f.shop[2],f.shop[3])<150))}}}
console.log(R);if(NG)for(const k in ex)console.log(k,ex[k].length,ex[k].slice(0,NG?60:16).join('\n   '));
