// 약속 장소가 어디든 그곳에서 가게까지 실제 길로 잰다. 길 조각(/map/)과 가게 목록(/shops.json)만 받고, 계산은 이 기기에서 한다.
window.jigakMap=(()=>{
const NEAR=2000,PLAIN=25,cache={};let shops=null,index=null;
const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined});if(!r.ok)throw Error(u);return r.json()};
// 칸과 주소 묶음은 눌러 담은 채로 두고 여기서 푼다
const unzip=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined});if(!r.ok)throw Error(u);return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()};
const tile=k=>cache[k]??=unzip(`/map/${k}.gz`).catch(e=>{delete cache[k];throw e});
const D=(a,b,c,d)=>Math.hypot((b-d)*111320*Math.cos(a*Math.PI/180),(a-c)*110950);
const all=async()=>shops??=await get('/shops.json');
// 가까운 추천 가게. [거리, 가게]
const nearest=async(a,b)=>(await all()).s.map(x=>[D(a,b,x[2],x[3]),x]).sort((x,y)=>x[0]-y[0])[0];
// P=[위도,경도,이름], M=내 위치 또는 null. 화면이 쓰는 모양(가게는 [이름,종류,x,y,AI 수,걷는 거리,길,AI 말,이름표,쪽 이름,역 주소,내 위치에서 거리])으로 돌려준다
// 붙여 넣은 글에서 이름을 찾을 때 쓰는 둘레 2.5km 가게 전부. [이름, 종류, 위도, 경도, AI 수, 직선거리, AI 말, 이름표, 쪽 이름, 역 주소]
const WIDE=2500;
const cells=async(a,b,r)=>{index??=await get('/map/index.json').then(o=>new Set(Object.entries(o).flatMap(([i,J])=>J.map(j=>i+'_'+j))));const K=[],y=r/110950,x=r/(111320*Math.cos(a*Math.PI/180));for(let i=Math.floor((a-y)/.02);i<=Math.floor((a+y)/.02);i++)for(let j=Math.floor((b-x)/.025);j<=Math.floor((b+x)/.025);j++)if(index.has(i+'_'+j))K.push(i+'_'+j);return K};
async function around([a,b]){const K=await cells(a,b,WIDE),L=(await Promise.all(K.flatMap(k=>[tile(k).then(o=>o.s),cache['n'+k]??=unzip(`/names/${k}.gz`).catch(e=>{delete cache['n'+k];throw e})]))).flat();
 return[...(await all()).s.map(x=>[x[0],x[1],x[2],x[3],x[4],D(a,b,x[2],x[3]),x[5],x[6],x[7],x[8]]),...L.map(x=>{const y=x[2]/1e5,z=x[3]/1e5;return[x[0],x[1],y,z,0,D(a,b,y,z),0,`=${x[0]}${x[2]}`,0,0]})].filter(x=>x[5]<=WIDE)}
async function make(P,M,more=[]){
 const[a,b]=P,mx=111320*Math.cos(a*Math.PI/180),my=110950,X=(la,ln)=>[(ln-b)*mx,(la-a)*my],m=M&&X(M[0],M[1]);
 index??=await get('/map/index.json').then(o=>new Set(Object.entries(o).flatMap(([i,J])=>J.map(j=>i+'_'+j))));
 const near=(await all()).s.filter(x=>D(a,b,x[2],x[3])<=NEAR),K=new Set,c=m?[m[0]/2,m[1]/2]:[0,0],V=Math.max(1300,m?Math.hypot(...m)/2+450:0),box=(x,y,r)=>{for(let i=Math.floor((a+(y-r)/my)/.02);i<=Math.floor((a+(y+r)/my)/.02);i++)for(let j=Math.floor((b+(x-r)/mx)/.025);j<=Math.floor((b+(x+r)/mx)/.025);j++)if(index.has(i+'_'+j))K.add(i+'_'+j)};
 box(0,0,more.length?WIDE+200:NEAR+200);if(m)box(...c,V);
 const C=await Promise.all([...K].map(tile)),nm=t=>t.toLowerCase().replace(/[^0-9a-z가-힣]/g,'');
 // AI가 부르지 않은 보통 가게(AI 수 0)는 약속 장소에서 가까운 순서로 밥집, 카페 25곳씩만 잰다
 for(const k of[1,0])near.push(...C.flatMap(c=>c.s).filter(x=>x[1]==k).map(x=>[D(a,b,x[2]/1e5,x[3]/1e5),x]).filter(x=>x[0]<1500).sort((x,y)=>x[0]-y[0]).slice(0,PLAIN*2).filter(([,x])=>!near.some(y=>{const n=nm(y[0]),m=nm(x[0]);return(n.includes(m)||m.includes(n))&&D(x[2]/1e5,x[3]/1e5,y[2],y[3])<60})).slice(0,PLAIN).map(([,x])=>[x[0],k,x[2]/1e5,x[3]/1e5,0,0,`=${x[0]}${x[2]}`,0,0]));
 near.push(...more.map((x,z)=>Object.assign([x[0],x[1],x[2],x[3],x[4],x[6],x[7],x[8],x[9]],{z})));
 const E=C.flatMap(c=>c.r),id=new Map,N=[],G=[],node=(y,x)=>{const k=y*1e8+x;let n=id.get(k);if(n===undefined){id.set(k,n=N.length);N.push([(x/1e5-b)*mx,(y/1e5-a)*my]);G.push([])}return n};
 const L=[];let big='',small='';
 for(const e of E){const q=[];let y=e[2],x=e[3];q.push([(x/1e5-b)*mx,(y/1e5-a)*my]);const u=node(y,x);for(let i=4;i<e.length;i+=2){y+=e[i];x+=e[i+1];q.push([(x/1e5-b)*mx,(y/1e5-a)*my])}const v=node(y,x),l={u,v,d:Math.max(e[0],.1),q};G[u].push(L.length);G[v].push(L.length);L.push(l);
  if(e[1]<2&&q.some(z=>Math.hypot(z[0]-c[0],z[1]-c[1])<V)){const s='M'+q.map(z=>Math.round(z[0])+' '+Math.round(-z[1])).join('L');e[1]?small+=s:big+=s}}
 // 끊긴 길에 붙지 않게 가장 큰 덩어리만 쓴다
 const lab=new Int32Array(N.length).fill(-1);let best=-1,size=0;for(let s=0,k=0;s<N.length;s++){if(lab[s]>=0)continue;const S=[s];lab[s]=k;let n=0;while(S.length){const u=S.pop();n++;for(const i of G[u]){const v=L[i].u==u?L[i].v:L[i].u;if(lab[v]<0){lab[v]=k;S.push(v)}}}if(n>size){size=n;best=k}k++}
 // 한 점에서 가장 가까운 길 위의 자리. {길, 앞 끝까지, 뒤 끝까지, 길까지}
 const snap=(x,y)=>{let r=null;for(const l of L){if(lab[l.u]!=best)continue;let s=0;const q=l.q;for(let i=1;i<q.length;i++){const[p0,p1]=q[i-1],w=q[i][0]-p0,h=q[i][1]-p1,n=w*w+h*h,g=Math.sqrt(n);if((!r||Math.min(Math.abs(p0-x),Math.abs(q[i][0]-x))-g<r.o)){const t=n?Math.max(0,Math.min(1,((x-p0)*w+(y-p1)*h)/n)):0,o=Math.hypot(p0+t*w-x,p1+t*h-y);if(!r||o<r.o)r={l,o,a:s+t*g,i,z:[p0+t*w,p1+t*h]}}s+=g}if(r?.l==l){r.b=Math.max(0,l.d-r.a);r.a=Math.min(r.a,l.d)}}return r};
 // 한 점에서 모든 갈림길까지 가장 짧은 거리. 역은 출구가 여럿이라 120m 안의 길로 바로 나간다고 본다
 const from=(x,y,st)=>{const d=new Float64Array(N.length).fill(1/0),pv=new Int32Array(N.length).fill(-1),S=snap(x,y),H=[];if(!S)return null;
  const push=(w,n)=>{let i=H.length;H.push([w,n]);while(i){const p=i-1>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p}},pop=()=>{const t=H[0],z=H.pop();if(H.length){H[0]=z;let i=0;for(;;){let k=2*i+1;if(k>=H.length)break;if(k+1<H.length&&H[k+1][0]<H[k][0])k++;if(H[i][0]<=H[k][0])break;[H[i],H[k]]=[H[k],H[i]];i=k}}return t},put=(n,w)=>{if(w<d[n]){d[n]=w;push(w,n)}};
  put(S.l.u,S.o+S.a);put(S.l.v,S.o+S.b);if(st)N.forEach((z,i)=>{const h=Math.hypot(z[0]-x,z[1]-y);if(h<=120&&lab[i]==best)put(i,h*1.2)});
  while(H.length){const[w,u]=pop();if(w>d[u])continue;for(const i of G[u]){const l=L[i],v=l.u==u?l.v:l.u;if(w+l.d<d[v]){pv[v]=i;put(v,w+l.d)}}}
  // 가게까지 거리와, 가게에서 이 점까지 그릴 길
  const to=T=>{const s=T.l==S.l?Math.abs(T.a-S.a):1/0,p=d[T.l.u]+T.a,q=d[T.l.v]+T.b;return Math.min(s+S.o,p,q)+T.o};
  const line=(T,X0,Y0)=>{const r=[X0,Y0,...T.z];const p=d[T.l.u]+T.a,q=d[T.l.v]+T.b;if(!(T.l==S.l&&Math.abs(T.a-S.a)+S.o<Math.min(p,q))){let n;if(p<=q){for(let i=T.i-1;i>=0;i--)r.push(...T.l.q[i]);n=T.l.u}else{for(let i=T.i;i<T.l.q.length;i++)r.push(...T.l.q[i]);n=T.l.v}
   while(pv[n]>=0){const l=L[pv[n]],f=l.v==n;for(const z of f?[...l.q].reverse():l.q)r.push(...z);n=f?l.u:l.v}}r.push(x,y);return r.map(Math.round)};
  return{to,line}};
 const st=/역$/.test(P[2]),A=from(0,0,st),B=m&&from(m[0],m[1],/역$/.test(M[2])),guess=1.24;
 const p=near.map(s=>{const[x,y]=X(s[2],s[3]),T=A&&snap(x,y),h=Math.hypot(x,y),k=m&&Math.hypot(x-m[0],y-m[1]),good=T&&T.o<250,w=good?A.to(T):h*guess,g=m?good&&B?B.to(T):k*guess:0,o=[s[0],s[1],Math.round(x),Math.round(y),s[4],Math.round(isFinite(w)?w:h*guess),0,s[5],s[6],s[7],s[8],Math.round(isFinite(g)?g:k*guess)];
  if(s.z>=0)o.z=s.z;
  if(good){Object.defineProperty(o,6,{get:()=>isFinite(w)?A.line(T,x,y):0});if(B)o.mine=()=>isFinite(g)?B.line(T,x,y):0}return o}).sort((x,y)=>y[4]-x[4]||x[5]-y[5]);
 const r=(await all()).r;return{from:[...new Set(p.filter(x=>x[4]&&r[x[10]]).map(x=>x[10]))].map(k=>[k,...r[k],p.filter(x=>x[10]==k).length]).sort((x,y)=>y[4]-x[4]),st:P[2],lat:a,lng:b,p,m:big,r:small,me:m&&m.map(Math.round),c,v:V}}
// 주소로 찾기. 길 이름이 든 묶음 하나만 받는다. [이름, 위도, 경도, 시군구]
const hash=t=>{let v=0;for(const c of t)v=Math.imul(v,31)+c.charCodeAt(0)>>>0;return v%1024};
async function address(q){
 const w=q.trim().replace(/([가-힣])(\d+(?:-\d+)?)$/,'$1 $2').replace(/(로)\s+(\d+(?:번|가)?길)/,'$1$2').split(/\s+/),i=w.findIndex((t,i)=>/^[가-힣0-9·.]*[가-힣][0-9·.]*(로|길)$/.test(t)&&(i==w.length-1||/^\d+(-\d+)?(번지)?,?$/.test(w[i+1]))||/^[가-힣0-9]+(동|리|가|읍|면)$/.test(t)&&/^\d+(-\d+)?(번지)?,?$/.test(w[i+1]||''));if(i<0)return[];
 const n=w[i],k='a'+hash(n),[A,B]=(w[i+1]||'').match(/\d+/g)?.map(Number)||[],o=await(cache[k]??=unzip(`/addr/${hash(n)}.gz`).catch(e=>{delete cache[k];throw e})),R=[];
 for(const[g,v]of o[n]||[]){const G=g.split(' ');if(!w.slice(0,i).every(t=>G.some(x=>x.startsWith(t.replace(/(특별자치시|특별자치도|특별시|광역시|도|시|군|구)$/,''))||/(동|읍|면)$/.test(t))))continue;
  let y=0,x=0,b=null;for(let j=0;j<v.length;j+=4){y+=v[j+2];x+=v[j+3];const a=v[j],c=v[j+1],s=A?Math.abs(a-A)*100+(Math.abs(a-A)%2?1e4:0)+Math.abs(c-(B||0)):Math.abs(j-v.length/2);if(!b||s<b[0])b=[s,a,c,y,x]}
  // 상가가 없는 번지는 같은 길에서 가장 가까운 번지로 잡고 '근처'라고 적는다
  R.push([A&&b[1]?`${n} ${b[1]}${b[2]?'-'+b[2]:''}${b[0]?' 근처':''}`:n,b[3]/1e5,b[4]/1e5,g,A?b[0]:0])}
 return R}
return{make,around,nearest,address,near:D}})();
