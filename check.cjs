// 화면을 실제로 눌러 본다. python3 -m http.server -d site 8123 을 띄우고 NODE_PATH=$(npm root -g) node check.cjs [그림을 둘 폴더]
const {chromium}=require('playwright'),U=process.env.URL||'http://127.0.0.1:8123',O=process.argv[2];(async()=>{const b=await chromium.launch();let bad=0;
const ok=(c,m)=>{if(!c){bad++;console.log('실패',m)}};
await Promise.all([[390,844],[360,640],[720,900],[1280,800]].map(async([w,h])=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,permissions:['clipboard-read','clipboard-write']});await c.addInitScript(()=>{delete Navigator.prototype.share});const p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(''+e));p.on('console',m=>m.type()=='error'&&er.push(m.text()));
const shot=n=>O&&p.screenshot({path:`${O}/${n}-${w}.png`}),big=()=>p.textContent('#big'),now=()=>p.getAttribute('#dial','aria-valuenow');
await p.goto(U+'/');await p.waitForTimeout(600);await shot('home');const first=await big();ok(/지각/.test(first),'첫 화면');
const q=await p.locator('#dial').boundingBox(),P=m=>{const g=m/90*2*Math.PI;return[q.x+q.width/2+Math.sin(g)*q.width*.42,q.y+q.height/2-Math.cos(g)*q.width*.42]};
await p.mouse.move(...P(35));await p.mouse.down();for(let m=38;m<=74;m+=3)await p.mouse.move(...P(m));await p.mouse.up();ok(+await now()>70,'다이얼 '+await now());ok(await big()!=first,'숫자가 바뀜');await p.waitForTimeout(400);ok(p.url().endsWith('#'+await now()),'주소에 시간');
const T=await now();await p.locator('#st a').nth(1).click();await p.waitForURL(/seongsu/);ok(await now()==T,'역을 바꿔도 시간 그대로');ok(await p.getAttribute('#st a[aria-current]','href')=='/seongsu','지금 역 표시');
await p.locator('#tabs button').nth(3).click();await p.locator('#list button').first().click();await p.waitForTimeout(900);await shot('ok');
const a=await p.$$eval('.act a',x=>x.map(y=>y.href));ok(/map\.kakao\.com\/link\/to\/.+,37\.\d+,127\.\d+$/.test(a[0]),a[0]);ok(/genrank\.com\/ko-kr\/e\/.+/.test(a[1]),a[1]);
await p.click('#send');await p.waitForTimeout(100);const t=await p.evaluate(()=>navigator.clipboard.readText());ok(/들렀다가 \d\d:\d\d까지 성수역으로 갈게 http.+#\d+$/.test(t),t);await p.click('#x');
await p.locator('#dial').focus();for(let i=0;i<9;i++)await p.keyboard.press('PageDown');ok(await now()=='10','키보드');ok(/전부 지각/.test(await big()),'10분이면 전부 지각');ok(/다녀올 수 있는 곳이 없어요/.test(await p.innerText('#list')),'빈 목록 안내');await shot('none');
await p.locator('#tabs button').nth(0).click();await p.locator('#list button').nth(1).click();await p.waitForTimeout(900);await shot('late');
await p.click('#x');await p.locator('#eat button').first().click();await p.waitForTimeout(400);ok(p.url().endsWith('#10-15'),'밥 시간이 주소에 '+p.url());await p.locator('#st a').nth(2).click();await p.waitForURL(/jongno3ga/);ok(await p.getAttribute('#eat button >> nth=0','aria-pressed')=='true','역을 바꿔도 밥 시간 그대로');await p.evaluate(()=>{location.hash='60'});await p.waitForTimeout(100);ok(await now()=='60','같은 탭에서 다른 시간 링크');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침');ok(!er.length,er.join());if(w==390)console.log(first,'|',t,'|',a)}));
const c=await b.newContext({javaScriptEnabled:false}),p=await c.newPage();for(const u of['gangnam','seongsu','jongno3ga','euljiro3ga','sinchon','konkuk','seomyeon','haeundae']){const r=await p.goto(`${U}/${u}/`);ok(r.ok()&&(await p.locator('#list li').count())>=20,'스크립트 없이 '+u);ok((await p.request.get(`${U}/og/${u}.png`)).ok(),'그림 '+u)}
await b.close();console.log(bad?`실패 ${bad}`:'모두 통과');process.exit(bad?1:0)})()
