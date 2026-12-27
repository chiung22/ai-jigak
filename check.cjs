// 화면을 실제로 눌러 본다. python -m http.server -d site 8123 을 띄우고 node check.cjs [그림을 둘 폴더]
const {chromium,devices}=require('playwright'),U=process.env.URL||'http://127.0.0.1:8123',O=process.argv[2];(async()=>{const b=await chromium.launch();let bad=0;
const ok=(c,m)=>{if(!c){bad++;console.log('실패',m)}};
await Promise.all([[320,568],[360,640],[390,844],[412,915],[720,900],[1280,800]].map(async([w,h])=>{
 const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,permissions:['clipboard-read','clipboard-write']});
 await c.addInitScript(()=>{delete Navigator.prototype.share});
 const p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(''+e));p.on('console',m=>m.type()=='error'&&er.push(m.text()));
 const shot=n=>O&&p.screenshot({path:`${O}/${n}-${w}.png`}),big=()=>p.textContent('#big'),now=()=>p.getAttribute('#dial','aria-valuenow');
 await p.goto(U+'/');await p.waitForTimeout(500);await shot('home');const first=await big();ok(/지각/.test(first),'첫 화면 '+w);
 // 모바일 2열 카드에서 AI N곳 텍스트와 지각 도장이 겹치지 않는지 실측
 const overlap=await p.evaluate(()=>[...document.querySelectorAll('#list li button')].slice(0,12).filter(btn=>{
  const sm=btn.querySelector('small')?.getBoundingClientRect(),st=btn.querySelector('.stamp')?.getBoundingClientRect();
  return sm&&st&&sm.right>st.left+1&&sm.bottom>st.top&&sm.top<st.bottom;
 }).length);
 ok(overlap===0,`카드 도장 겹침 ${overlap}건 (${w}px)`);
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'첫 화면 가로 넘침 '+w);
 if(w===390||w===1280){
  const q=await p.locator('#dial').boundingBox(),P=m=>{const g=m/90*2*Math.PI;return[q.x+q.width/2+Math.sin(g)*q.width*.42,q.y+q.height/2-Math.cos(g)*q.width*.42]};
  await p.mouse.move(...P(35));await p.mouse.down();for(let m=38;m<=74;m+=3)await p.mouse.move(...P(m));await p.mouse.up();
  ok(+await now()>70,'다이얼 '+await now());ok(await big()!=first,'숫자가 바뀜');await p.waitForTimeout(400);ok(p.url().endsWith('#'+await now()),'주소에 시간');
  const T=await now();await p.locator('#st a').nth(1).click();await p.waitForURL(/seongsu/);ok(await now()==T,'역을 바꿔도 시간 그대로');ok(await p.getAttribute('#st a[aria-current]','href')=='/seongsu/','지금 역 표시');
  await p.locator('#tabs button').nth(3).click();await p.locator('#list button').first().click();await p.waitForTimeout(700);await shot('ok');
  const a=await p.$$eval('.act a',x=>x.map(y=>y.href));
  ok(/map\.kakao\.com\/link\/to\/.+,37\.\d+,127\.\d+$/.test(a[0]),a[0]);
  ok(/\/seongsu\/shop\//.test(a[1]),a[1]);
  ok(/genrank\.com\/ko-kr\/e\/.+/.test(a[2]),a[2]);
  await p.click('#alm');await p.waitForTimeout(200);ok(await p.locator('#alarm-bar').isVisible(),'일어날 때 알람 켜짐');
  const name=await p.innerText('#goin h2');await p.locator('.act a',{hasText:'자세히'}).click();await p.waitForURL(/shop/);ok(await p.locator('#alarm-bar').isVisible(),'자세히 쪽에서도 알람 이어짐');
  await p.goBack();await p.waitForTimeout(500);ok(await p.locator('#go').isVisible()&&await p.innerText('#goin h2')==name,'돌아오면 가게 창이 열려 있음');
  await p.click('#alarm-stop');await p.waitForTimeout(100);ok(!(await p.locator('#alarm-bar').isVisible()),'알람 끄기');
  await p.click('#send');await p.waitForTimeout(100);const t=await p.evaluate(()=>navigator.clipboard.readText());ok(/들렀다가 \d\d:\d\d까지 성수역으로 갈게 http.+#\d+$/.test(t),t);
  await p.click('#x');
  await p.locator('#dial').focus();for(let i=0;i<9;i++)await p.keyboard.press('PageDown');ok(await now()=='10','키보드');ok(/전부 지각/.test(await big()),'10분이면 전부 지각');ok(/다녀올 수 있는 곳이 없어요/.test(await p.innerText('#list')),'빈 목록 안내');await shot('none');
  await p.locator('#tabs button').nth(0).click();await p.locator('#list button').nth(1).click();await p.waitForTimeout(500);await shot('late');
  await p.click('#x');await p.locator('#eat button').first().click();await p.waitForTimeout(400);ok(p.url().endsWith('#10-15'),'밥 시간이 주소에 '+p.url());
  await p.fill('#q','성수');await p.waitForTimeout(400);ok(await p.locator('#hits li').count()>0,'내 위치 검색');
  await p.locator('#hits button').first().click();await p.waitForTimeout(200);ok(await p.textContent('#gps')=='지우기','내 위치 적용');
  await p.click('#gps');await p.waitForTimeout(100);
  await p.fill('#q','없는장소테스트xyz');await p.waitForTimeout(300);ok(/못 찾았어요/.test(await p.textContent('#where')),'없는 장소 안내');
 }
 if(w===360||w===412){
  await p.goto(U+'/seongsu/#60');const u=p.url();await p.locator('#list button').first().click();await p.goBack();await p.waitForTimeout(200);ok(p.url()==u&&await p.locator('#go').isHidden(),'뒤로 가기는 창만 닫음');
  await p.goto(U+'/');await p.locator('#dial').focus();await p.keyboard.press('ArrowRight');await p.waitForTimeout(400);await p.reload();ok(await p.locator('#resume').isVisible(),'다이얼을 돌려도 지난번 역이 남음');
 }
 if(w===360||w===390){
  await p.goto('about:blank');await p.goto(U+'/gangnam/#35');await p.locator('#tabs button').nth(3).click();const n=await p.locator('.drop').count(),gone=await p.locator('#list b').first().innerText();ok(n>3,'생존 탭에 떼기');ok(await p.evaluate(()=>[...document.querySelectorAll('.wall .paper b')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1)),'종이 글자 잘림 '+w);
  await p.locator('.drop').first().click();ok(await p.locator('.drop').count()==n-1&&await p.locator('#go').isHidden(),'떼면 그 종이만 떨어짐');await p.reload();await p.locator('#tabs button').nth(3).click();ok(await p.locator('.drop').count()==n-1,'새로 고쳐도 뗀 채');await shot('pick');
  await p.locator('#pick .pri').click();await p.waitForTimeout(150);const m=await p.evaluate(()=>navigator.clipboard.readText());ok(new RegExp(`${n-1}곳이야. 하나 골라 줘 http.+#35-(15|30)~`).test(m),m);
  const c2=await b.newContext({viewport:{width:w,height:h}}),r=await c2.newPage();r.on('pageerror',e=>er.push('받은 쪽 '+e));await r.goto(m.match(/http\S+/)[0]);const L=await r.locator('#list b').allInnerTexts();ok(L.length==n-1&&!L.includes(gone)&&!await r.locator('.drop').count(),'받은 사람은 남은 곳만 '+L.length);ok(await r.evaluate(()=>document.querySelector('#pick').getBoundingClientRect().bottom<=innerHeight+1),'받은 사람에게 목록부터 보임');if(O)await r.screenshot({path:`${O}/got-${w}.png`});
  await r.locator('#list button').first().click();await r.waitForTimeout(200);ok(await r.locator('#go').isVisible(),'받은 곳에서 하나 고르기');await r.goBack();await r.waitForTimeout(200);ok(await r.locator('#list b').count()==n-1,'닫아도 그대로');await r.locator('#pick button').click();await r.waitForTimeout(400);ok(!r.url().includes('~')&&await r.locator('#list b').count()==n,'전체 보기');
  await r.goto('about:blank');await r.goto(U+'/gangnam/#35~zzzz');ok(/목록에 없어요/.test(await r.innerText('#pick')),'없어진 가게 안내');await c2.close();
  while(await p.locator('.drop').count())await p.locator('.drop').first().click();ok(/다 뗐어요/.test(await p.innerText('#pick'))&&!await p.locator('#pick .pri').count(),'다 빼면 보내기 없음');await p.locator('#pick [data-a=undo]').click();ok(await p.locator('.drop').count()==n,'되돌리기');
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'생존 탭 가로 넘침 '+w);
 }
 if(w<400)for(const u of['/cafe/','/dining/','/report/','/q/places-dining--seoul-jongno/']){await p.goto(U+u);ok(await p.evaluate(()=>[...document.querySelectorAll('.tbl-wrap')].every(x=>x.scrollWidth<=x.clientWidth)),`표가 잘림 ${u} ${w}`)}
 ok(!er.length,`${w}px 에러: `+er.join());
 if(w==390)console.log(first,'| overlap:',overlap);
}));
// 진짜 폰처럼 열었을 때 떨어진 종이가 화면을 넓히지 않고, 종이 글자가 12px 아래로 작아지지 않는다
await Promise.all(['Pixel 7','iPhone SE'].map(async n=>{const c=await b.newContext(devices[n]),p=await c.newPage(),w=devices[n].viewport.width;await p.goto(U+'/euljiro3ga/#90-15');await p.locator('#tabs button').nth(3).tap();
 ok(await p.evaluate(()=>[...document.querySelectorAll('.wall .paper b')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=12)),'종이 글자 너무 작음 '+n);
 await p.locator('.drop').nth(2).tap();for(const t of[250,600]){await p.waitForTimeout(t);ok(await p.evaluate(()=>innerWidth)==w,'떨어진 종이가 화면을 넓힘 '+n)}await p.locator('.paper').first().tap();await p.waitForTimeout(300);ok(await p.evaluate(()=>innerWidth)==w,'가게 창이 화면 밖으로 나감 '+n);await c.close()}));
const c=await b.newContext({javaScriptEnabled:false}),p=await c.newPage();
for(const u of['gangnam/','seongsu/','jongno3ga/','euljiro3ga/','sinchon/','konkuk/','seomyeon/','haeundae/','cafe/','dining/','report/','q/places-cafes--seoul-gangnam/','q/places-dining--seoul-seongdong/']){
 const r=await p.goto(`${U}/${u}`);ok(r.ok()&&/출처:/.test(await p.content()),'스크립트 없이 '+u);
}
for(const u of['gangnam','seongsu','jongno3ga','euljiro3ga','sinchon','konkuk','seomyeon','haeundae']){
 ok((await p.request.get(`${U}/og/${u}.png`)).ok(),'그림 '+u);
}
await b.close();console.log(bad?`실패 ${bad}`:'모두 통과');process.exit(bad?1:0)})()
