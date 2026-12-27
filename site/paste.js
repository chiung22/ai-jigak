// 붙여 넣은 AI 답에서 가게 이름을 찾는다. 글은 이 기기 밖으로 나가지 않는다. 받는 것은 둘레 가게 이름표(/names/)뿐이다.
window.jigakPaste=(()=>{
const nm=t=>t.toLowerCase().replace(/[^0-9a-z가-힣]/g,'');
// 가게가 아니라 설명 칸이나 묶음 제목인 말
const LABEL=/^(위치|주소|메뉴|대표|시그니처|인기|특징|장점|단점|가격|영업|운영|시간|휴무|분위기|전화|연락처|주차|예약|평점|별점|리뷰|이유|한 ?줄|팁|tip|참고|주의|출처|링크|도보|거리|좌석|웨이팅|추천)/i,
 GROUP=/(맛집|추천|데이트|혼밥|회식|모임|가성비|분위기|코스|정리|결론|기준|근처|주변|골목|거리|상권|순위|날|경우|한 끼|식사|선택|방법|안내|좋은 곳|갈 때)$|^((갤러리|한옥|감성|대형|루프탑|브런치|디저트|베이커리|로스터리|전통|이색|테마|유명|인기|조용한|신상|동네|프랜차이즈|창고형|좋은|오래된)\s*)?(카페|한식|중식|일식|양식|분식|고기|구이|회|해산물|국밥|면|면요리|냉면|국물|술집|주점|디저트|베이커리|브런치|음식|요리|브랜드|기타|빈티지|갤러리|루프탑|전통차|디카페인|한옥|대형|감성|커피|케이크|가게|이름|상호|식당|매장|번호)$/,
 JOSA=/(이라는|이라고|에서는|에서|으로|이나|처럼|까지|부터|은|는|이|가|을|를|과|와|도|의|에|로|나)$/,
 BRANCH=/(본점|직영점|[가-힣0-9]{1,6}점|[가-힣]{2,5}역)$/;
// 이름에서 지점과 동네 말을 뗀 것
const base=(t,area)=>{let w=t.trim().split(/\s+/);while(w.length>1&&(BRANCH.test(w.at(-1))||area.has(nm(w.at(-1)))))w.pop();if(w.length>1&&area.has(nm(w[0])))w.shift();let k=nm(w.join(' '));const m=k.match(/^(.{2,}?)(본점|직영점)$/);return m?m[1]:k};
const areaOf=st=>{const s=nm(st),a=s.replace(/(입구역|역|동)$/,'');return new Set([s,a,a+'동',a+'역',a+'점','서울','부산'].filter(x=>x.length>1))};
// 가게 [이름, 종류, 위도, 경도, AI 수, 약속 장소에서 직선거리, ...]을 이름으로 찾게 묶는다
function book(shops,st){const A=areaOf(st),B=new Map,put=(k,s,w)=>{if(k.length<2)return;const o=B.get(k);if(!o||(s[4]>0)-(o[0][4]>0)>0||(s[4]>0)==(o[0][4]>0)&&(w>o[1]||w==o[1]&&s[5]<o[0][5]))B.set(k,[s,w])};
 for(const s of shops){put(nm(s[0]),s,2);const b=base(s[0],A);if(b!=nm(s[0]))put(b,s,1);const c=s[0].replace(/\s*[(（].*$|\s+[-–]\s+.*$/,'');if(c!=s[0])put(base(c,A),s,1);
  // 띄어 쓰지 않은 지점: 어니언성수점
  const n=nm(s[0]),m=n.match(/^(.{2,}?)(본점|직영점)$/);if(m)put(m[1],s,1);for(const a of A)for(const e of[a,a+'점',a+'본점',a+'역점',a+'직영점'])if(n.endsWith(e)&&n.length-e.length>1)put(n.slice(0,-e.length),s,1)}
 return{A,B,all:shops.map(s=>[nm(s[0]),s])}}
const look=({A,B},t)=>B.get(nm(t))||B.get(base(t,A))||(/^(카페|커피|식당)\s+\S/.test(t)&&nm(t).length>5?B.get(nm(t.replace(/^\S+\s+/,''))):null)||(()=>{const n=nm(t);for(const a of A)for(const e of[a+'점',a+'본점',a+'역점',a+'직영점',a])if(n.endsWith(e)&&n.length-e.length>1){const r=B.get(n.slice(0,-e.length));if(r)return r}})();
// 정부 자료 이름이 더 길게 적힌 곳: 대림창고 → 성수동대림창고갤러리. 가까운 곳부터
const inside=({all,A},t)=>{const k=base(t,A);if(k.length<4)return null;const m=all.filter(x=>x[0].includes(k)&&x[0].length<k.length+8).sort((a,b)=>b[0].startsWith(k)-a[0].startsWith(k)||a[1][5]-b[1][5])[0];return m&&[m[1],0]};
const clean=l=>l.replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/https?:\S+/g,' ').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,' ');
// 한 줄에서 이름이 올 만한 자리: 굵은 글씨, 줄 앞, 쌍점과 줄표와 쉼표 사이
function heads(l){const bold=[...l.matchAll(/\*\*(.+?)\*\*/g)].map(m=>m[1]),mark=/^\s*([-*•·▪◦‣+]|\d{1,2}[.)]|[①-⑳]|#{1,6}\s|\|)/.test(l),s=l.replace(/\*\*|__|`/g,'').replace(/^\s*(?:[-*•·▪◦‣+>|]|\d{1,2}[.)]|[①-⑳]|#{1,6}\s)+\s*/,'').replace(/^\d{1,2}[.)]\s*/,'').trim(),
 cut=x=>x.split(/\s*[:：—–|(（)）\[\]"“”'‘’「」『』→]\s*|\s+[-~/]\s+|\s*[,，]\s+|\s*·\s*/).map(x=>x.trim()).filter(x=>nm(x).length>1);
 return{s,mark:mark||bold.length>0,bold,parts:[...new Set([...bold.flatMap(cut),...cut(s)])],dash:(s.match(/^(.*?)\s*(?:[—–]|\s-\s)/)||[])[1]}}
function find(text,bk){const out=[],used=new Set;let lost=0;
 const add=(s,line,said)=>{const k=nm(s[0])+Math.round(s[2]*1e3);if(used.has(k))return;used.add(k);out.push({shop:s,name:said,line})};
 for(const raw of clean(text).split(/\n+/)){if(!raw.trim())continue;const{s,mark,parts,dash}=heads(raw),F=[];
  for(const[i,p]of parts.entries()){if(i==0&&LABEL.test(p)&&parts.length>1&&p.length<9&&!look(bk,p)?.[0][4])break;
   const w=p.split(/\s+/);let hit=null;
   for(let n=Math.min(w.length,6);n&&!hit;n--){const t=w.slice(0,n).join(' '),r=look(bk,t),L=nm(t).length;if(!r)continue;const whole=n==w.length;
    if(r[0][4]?L>2||whole:whole&&(L>2||mark)&&!GROUP.test(t)&&!bk.A.has(nm(t))||L>3&&i==0&&(n>1||mark&&w.length<3))hit=[r[0],L+(whole?3:0)+(r[0][4]?20:0)+(i?0:9),i,t]}
   if(!hit&&mark&&i<2&&w.length<4&&!GROUP.test(p)&&!LABEL.test(p)){const r=inside(bk,p);if(r)hit=[r[0],nm(p).length+(i?0:9),i,p]}
   // 쉼표로 이어 적은 문장: 난포, 미쁘동, 소바식당이 유명해요
   if(!hit)for(let a=0;a<w.length&&!hit;a++)for(let n=Math.min(4,w.length-a);n;n--){const t=w.slice(a,a+n).join(' '),q=JOSA.test(t)&&!look(bk,t)?t.replace(JOSA,''):t,r=look(bk,q),L=nm(q).length;if(r?.[0][4]&&(L>2||parts.length>2&&q==t&&a+n==w.length)&&!GROUP.test(q)&&!bk.A.has(nm(q))){hit=[r[0],L+20,i,q];break}}
   if(hit)F.push(hit)}
  // 줄 앞에 없으면 문장 속에서 찾는다. 흔한 낱말과 헷갈리지 않게 이름이 길 때만 본다
  if(!F.length){const w=s.split(/[\s,()·]+/);for(let i=0;i<w.length;i++)for(let n=Math.min(4,w.length-i);n;n--){const t=w.slice(i,i+n).join(' ');let r=look(bk,t),q=t;if(!r&&JOSA.test(t)){q=t.replace(JOSA,'');r=look(bk,q)}const L=nm(q).length;if(r&&!GROUP.test(q)&&!bk.A.has(nm(q))&&(r[0][4]?L>2:L>4)){F.push([r[0],L+(r[0][4]?20:0),i+1,q]);i+=n-1;break}}
   if(F.some(f=>f[0][4]))F.splice(0,1e9,...F.filter(f=>f[0][4]))}
  if(F.length){const ai=F.filter(f=>f[0][4]);if(ai.length)for(const f of ai)add(f[0],s,f[3]);else{const f=F.sort((a,b)=>b[1]-a[1])[0];add(f[0],s,f[3])}continue}
  // 이름처럼 보이는데 못 찾은 것도 숨기지 않는다
  const t=(dash?.split(/[:：]\s*/).at(-1)||parts[0]||'').replace(/\*\*/g,'').trim();if(mark&&parts.length>1&&nm(t).length>1&&t.length<19&&t.split(/\s+/).length<4&&!LABEL.test(t)&&!GROUP.test(t)&&!bk.A.has(nm(t))&&!used.has(nm(t))){used.add(nm(t));out.push({shop:null,name:t,line:s});lost++}}
 return out}
return{find,book}})();
