// 화면을 실제로 눌러 본다. python -m http.server -d site 8123 을 띄우고 node check.cjs [그림을 둘 폴더]
const {chromium,devices}=require('playwright'),U=process.env.URL||'http://127.0.0.1:8123',O=process.argv[2];(async()=>{const b=await chromium.launch();let bad=0;
const ok=(c,m)=>{if(!c){bad++;console.log('실패',m)}};
// 시계는 오후 3시에 세워 두고 본다
const NOW=new Date('2026-12-27T15:00:20+09:00'),open=async(o,er)=>{const c=await b.newContext({locale:'ko-KR',timezoneId:'Asia/Seoul',permissions:['clipboard-read','clipboard-write','geolocation'],hasTouch:true,...o});await c.clock.setFixedTime(NOW);
 await c.addInitScript(()=>{delete Navigator.prototype.share});const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>er.push(''+e));p.on('console',m=>m.type()=='error'&&er.push(m.text()));return p};
const copied=p=>p.evaluate(()=>navigator.clipboard.readText()),left=p=>p.getAttribute('#dial','aria-valuenow'),wide=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),fits=p=>p.evaluate(()=>[...document.querySelectorAll('.wall .paper b')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1&&parseFloat(getComputedStyle(e).fontSize)>=12));
const go=async(p,u)=>{await p.goto('about:blank');await p.goto(U+u)},find=async(p,t,at='#q')=>{await p.fill(at,t);await p.waitForFunction(()=>!document.querySelector('#hits').hidden||/못/.test(document.querySelector('#where').textContent))},ready=p=>p.waitForFunction(()=>/지각|제시간|추천할/.test(document.querySelector('#big').textContent)&&document.querySelector('#rec')),place=async(p,t)=>{await find(p,t,'#pl');await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#hits').hidden);await p.waitForTimeout(60);await ready(p);await p.waitForTimeout(350)};
const job=(name,f)=>async()=>{const er=[];try{await f(er)}catch(x){ok(0,name+' 멈춤: '+x.message.split('\n').slice(0,3).join(' '))}ok(!er.length,name+' 에러: '+er.join())};
await Promise.all([
...[[320,568],[360,640],[390,844],[412,915],[720,900],[1280,800]].map(([w,h])=>job(w+'px',async er=>{
 const p=await open({viewport:{width:w,height:h}},er),shot=n=>O&&p.screenshot({path:`${O}/${n}-${w}.png`}),big=()=>p.textContent('#big');
 await go(p,'/');await p.waitForTimeout(500);await shot('home');const first=await big();ok(/지각/.test(first),'첫 화면 '+w);ok(await wide(p),'첫 화면 가로 넘침 '+w);
 ok(await p.inputValue('#at')=='15:45'&&await p.locator('#box').isHidden(),'첫 화면은 약속 45분 전, 추천은 접힘');
 ok(!/마시듯|사람답게|생존/.test(await p.innerText('body')),'없앤 단추가 남음');
 await p.click('#rec');await p.waitForTimeout(600);ok(await p.locator('.paper').count()>2&&await fits(p),'추천 종이 '+w);ok(await wide(p),'추천 가로 넘침 '+w);await shot('rec');
 const [m,c]=(await p.innerText('#tabs')).match(/\d+/g);ok(await p.locator('.paper').count()==+(+m||c)&&await p.getAttribute(`#tabs button:nth-child(${+m?1:2})`,'aria-pressed')=='true','밥집 먼저, 없으면 카페');
 await p.locator('#tabs button').nth(0).click();if(!+m)ok(/밥집이 없어요. 카페는 \d+곳 있고, 밥집은 약속 \d+분 전부터 있어요/.test(await p.innerText('#list')),await p.innerText('#list'));await shot('meal');
 await p.locator('#tabs button').nth(1).click();ok(await p.locator('.paper').count()==+(await p.innerText('#tabs button:nth-child(2)')).match(/\d+/)[0]&&await fits(p),'카페 따로');await shot('cafe');
 if(w==390)console.log(first);
 if(w<400)for(const u of['/cafe/','/dining/','/report/','/q/places-dining--seoul-jongno/']){await p.goto(U+u);ok(await p.evaluate(()=>[...document.querySelectorAll('.tbl-wrap')].every(x=>x.scrollWidth<=x.clientWidth)),`표가 잘림 ${u} ${w}`)}
})),
job('약속 시간',async er=>{const p=await open({viewport:{width:390,height:844}},er),big=()=>p.textContent('#big');await go(p,'/gangnam/');
 const a=await big();await p.fill('#at','16:10');ok(await left(p)=='70'&&await big()!=a,'시간을 넣으면 70분');await p.waitForTimeout(400);ok(p.url().endsWith('#1610'),'주소에 약속 시각 '+p.url());
 await p.reload();ok(await left(p)=='70'&&await p.inputValue('#at')=='16:10','새로 고쳐도 그대로');
 await p.fill('#at','18:30');ok(/3시간 30분/.test(await p.innerText('#sub')),'90분 넘는 약속 '+await p.innerText('#sub'));
 await p.fill('#at','14:20');ok(/14:20은 벌써 지났어요/.test(await p.innerText('#where')),'지난 시각 안내');await p.locator('#dial').focus();ok(await p.inputValue('#at')=='18:30','지난 시각은 안 받음');
 for(let i=0;i<9;i++)await p.keyboard.press('PageDown');ok(await left(p)=='10'&&await p.inputValue('#at')=='15:10','다이얼을 돌리면 약속 시각도 바뀜');ok(/전부 지각/.test(await big()),'10분이면 전부 지각');
 await p.click('#rec');ok(/밥집이 없어요. 밥집은 약속 \d+분 전부터 있어요/.test(await p.innerText('#list'))&&await p.locator('#pick').isHidden(),'갈 곳 없을 때');
 await go(p,'/gangnam/#1430');ok(/14:30 약속은 벌써 지났어요/.test(await p.innerText('#where'))&&await left(p)=='45','지난 약속 링크');await go(p,'/gangnam/#60-15');ok(await left(p)=='60','옛 주소도 읽음');
 // 자정을 넘기는 약속과, 시간이 흐르는 것
 await p.context().clock.setFixedTime(new Date('2026-12-27T23:40:00+09:00'));await go(p,'/gangnam/#0020');ok(await left(p)=='40','자정 넘긴 약속 '+await left(p));await p.context().clock.setFixedTime(new Date('2026-12-27T23:55:00+09:00'));await p.waitForFunction(()=>document.querySelector('#dial').getAttribute('aria-valuenow')=='25',null,{timeout:7000}).catch(()=>ok(0,'시간이 흘러도 그대로'));ok(await p.inputValue('#at')=='00:20','약속 시각은 그대로')}),
job('다이얼',async er=>{const p=await open({viewport:{width:1280,height:800}},er);await go(p,'/');const q=await p.locator('#dial').boundingBox(),P=m=>{const g=m/90*2*Math.PI;return[q.x+q.width/2+Math.sin(g)*q.width*.44,q.y+q.height/2-Math.cos(g)*q.width*.44]};ok(q.width>=460,'컴퓨터에서 지도 크기 '+q.width);
 await p.mouse.move(...P(45));await p.mouse.down();for(let m=48;m<=74;m+=3)await p.mouse.move(...P(m));await p.mouse.up();ok(+await left(p)>70,'다이얼 '+await left(p));const t=await p.inputValue('#at');let cur;
 cur=await p.inputValue('#pl');ok(cur=='강남역','첫 약속 장소 '+cur);
 await place(p,'코엑스');ok(await p.inputValue('#at')==t&&/@37\.51\d*,127\.0[56]\d*,/.test(p.url()),'약속 장소를 바꿔도 시간 그대로 '+p.url());ok(!/강남역/.test(await p.innerText('#sub')),'새 약속 장소로 셈');
 await go(p,'/');ok(/코엑스/.test(await p.innerText('#resume')),'지난번 약속 장소 이어서 보기');await p.click('#resume a');await ready(p);ok(/^코엑스/.test(await p.inputValue('#pl')),'이어서 보기 누르기')}),
job('내 위치',async er=>{const p=await open({viewport:{width:390,height:844}},er),where=()=>p.innerText('#where'),shot=n=>O&&p.screenshot({path:`${O}/${n}.png`});await go(p,'/haeundae/#1600');
 // 두 곳을 넣으면 지도가 한가운데로 온다
 const mid=()=>p.evaluate(()=>{const b=document.querySelector('#dial').getBoundingClientRect(),c=[b.left+b.width/2,b.top+b.height/2],T=[...document.querySelectorAll('#over text')],q=t=>{const r=t.getBoundingClientRect();return[r.left+r.width/2-c[0],r.top+r.height/2-c[1]]},n=T.find(t=>t.textContent=='나'),s=T.find(t=>t!=n&&!/^\d+$/.test(t.textContent));return n?[(q(n)[0]+q(s)[0])/2,(q(n)[1]+q(s)[1])/2,Math.hypot(q(n)[0]-q(s)[0],q(n)[1]-q(s)[1])]:q(s)});
 await find(p,'뚝섬역');await shot('hits');await p.locator('#hits button').first().click();await ready(p);ok(await p.inputValue('#q')=='뚝섬역'&&await p.inputValue('#pl')=='뚝섬역'&&await p.inputValue('#at')=='16:00','해운대에서 뚝섬역을 넣으면 뚝섬역에서 추천');ok(/약속 장소도 뚝섬역으로/.test(await where()),await where());let c=await mid();ok(Math.hypot(...c)<4,'약속 장소가 한가운데 '+c);
 await place(p,'성수역');ok(/뚝섬역에서 가게에 들렀다 성수역까지/.test(await where()),await where());c=await mid();ok(Math.abs(c[0])<4&&Math.abs(c[1])<4&&c[2]>30,'두 곳의 한가운데 '+c);await p.waitForTimeout(300);await shot('me');
 await p.click('#rec');await p.locator('.paper').first().click();await p.waitForTimeout(900);ok(await p.locator('#over .way').count()==2,'내 위치에서 가게, 가게에서 약속 장소까지 두 길');await shot('way');await p.click('#x');
 await p.reload();await ready(p);ok(await p.inputValue('#q')=='뚝섬역'&&await p.inputValue('#pl')=='성수역','새로 고쳐도 그대로');ok(!decodeURIComponent(p.url()).includes('뚝섬'),'주소에 내 위치 없음 '+decodeURIComponent(p.url()));
 await p.click('#gps');await ready(p);ok(await p.inputValue('#q')==''&&await p.inputValue('#pl')=='성수역','내 위치만 지우기');
 for(const t of['잠실역','역삼동','해운대','광화문역','코엑스']){await go(p,'/');await place(p,t);const n=+((await p.textContent('#big')).match(/\d+/)||[0])[0];ok(n>3,t+' 둘레 추천 '+n);if(t=='역삼동')ok(/^역삼/.test(await p.inputValue('#pl')),'역삼동 '+await p.inputValue('#pl'))}
 // AI 추천이 없는 동네와 주소
 await go(p,'/');await place(p,'동래역');ok(/^가까운 가게 \d+곳 제시간/.test(await p.innerText('#big'))&&/동래역 둘레에는 AI가 추천한 가게가 없어요/.test(await where()),'AI 추천 없는 곳 '+await where());ok(!/\(\)/.test(await p.innerText('#src')),'빈 출처 없음');ok((await p.getAttribute('#road path','d')).length>5000,'지도가 차 있다');
 await p.click('#rec');for(const k of['밥집','카페']){await p.locator('#tabs button',{hasText:k}).click();ok(await p.locator('.paper.plain').count()>=5&&/AI 추천은 아니지만/.test(await p.innerText('#list')),`동래역 ${k} `+await p.locator('.paper').count())}
 await p.locator('.paper').first().click();ok(/AI가 추천한 곳은 아니에요/.test(await p.innerText('#go'))&&!/GenRank|자세히/.test(await p.innerText('#go .act')),'보통 가게는 AI 추천이 아니라고 적는다');await p.click('#x');
 {await p.locator('#tabs button',{hasText:'카페'}).click();const m0=+(await p.locator('#pick .pri').innerText()).match(/\d+/)[0];await p.locator('#pick .pri').click();await p.waitForTimeout(150);const u=(await copied(p)).match(/http\S+/)[0],r=await open({viewport:{width:390,height:844}},er);await r.goto(u);await ready(r);ok(await r.locator('.paper').count()==m0,'보통 가게도 링크로 보낸다 '+m0)}
 await find(p,'부산 동래구 충렬대로 200');ok(/^충렬대로 200\s+부산 동래구/.test(await p.innerText('#hits')),'주소 찾기 '+await p.innerText('#hits'));await p.keyboard.press('Enter');await p.waitForFunction(()=>/충렬/.test(document.querySelector('#q').value));await ready(p);c=await mid();ok(Math.abs(c[0])<4&&Math.abs(c[1])<4&&c[2]>20,'주소와 약속 장소의 한가운데 '+c);
 await go(p,'/');await find(p,'충렬대로 200');await p.keyboard.press('Enter');await p.waitForFunction(()=>/충렬/.test(document.querySelector('#q').value));await ready(p);await p.waitForTimeout(400);ok(/역$/.test(await p.inputValue('#pl'))&&!/충렬/.test(decodeURIComponent(p.url())),'집 주소는 링크에 안 담고 가까운 역으로 '+await p.inputValue('#pl'));
 await go(p,'/');for(const [t,r] of[['판교역',/^판교역/],['제주공항',/제주국제공항/],['전주한옥마을',/전주 한옥마을/],['역삼동 736-1',/역삼동 736-1/],['춘천역',/춘천역/],['목포역',/목포역/]]){await place(p,t);const n=+((await p.innerText('#big')).match(/\d+/)||[0])[0];ok(r.test(await p.inputValue('#pl'))&&n>0&&!await p.locator('#rec').isHidden(),`${t} → ${await p.inputValue('#pl')} ${await p.innerText('#big')}`)}
 await find(p,'없는장소테스트xyz');ok(/못 찾았어요/.test(await where()),'없는 장소 안내');
 await go(p,'/gangnam/');await p.context().setGeolocation({latitude:37.5571,longitude:126.9411});await p.click('#gps');await p.waitForFunction(()=>document.querySelector('#q').value);await ready(p);ok(await p.inputValue('#q')=='지금 있는 곳'&&/역$/.test(await p.inputValue('#pl')),'지금 위치 '+await p.inputValue('#pl'));
 {const r=await open({viewport:{width:390,height:844}},er);await r.context().setGeolocation({latitude:35.3617,longitude:127.5860});await go(r,'/');await r.click('#gps');await r.waitForFunction(()=>document.querySelector('#q').value);await ready(r);ok(/[읍면동리]$/.test(await r.inputValue('#pl')),'역 없는 곳의 지금 위치 '+await r.inputValue('#pl'))}await p.waitForTimeout(400);ok(!/37\.5571|126\.9411/.test(p.url()),'주소에 내 자리 없음');
 await place(p,'서면역');ok(/걸어서 못 가요/.test(await where()),'걸어서 못 가는 약속 장소 '+await where());
 // 다른 곳에서 약속한 링크
 await p.click('#rec');await p.waitForTimeout(500);await p.locator('.drop').first().click();await p.locator('#pick .pri').click();await p.waitForTimeout(150);const m=await copied(p),n=+m.match(/(\d+)곳이야/)[1],r2=await open({viewport:{width:390,height:844}},er);await r2.goto(m.match(/http\S+/)[0]);await ready(r2);ok(await r2.locator('.paper').count()==n&&await r2.inputValue('#pl')=='서면역','받은 링크 '+n);
 await p.route('**/map/*',x=>x.abort());await go(p,'/');await find(p,'노원역','#pl');await p.keyboard.press('Enter');await p.waitForSelector('#retry');ok(/못 불러왔어요/.test(await p.textContent('#big')),'지도 못 불러옴');await p.unroute('**/map/*');await p.click('#retry');await ready(p);ok(/노원역/.test(await p.innerText('#sub')),'다시 시도');er.splice(0,99,...er.filter(x=>!/ERR_FAILED/.test(x)))}),
job('링크와 한글 입력',async er=>{const p=await open({viewport:{width:390,height:844}},er);
 await go(p,'/#1600@37.4979,127.0276,'+encodeURIComponent('<img src=x onerror=window.X=1>'));await p.click('#rec');await p.locator('.paper').first().click();await p.waitForTimeout(400);ok(!await p.evaluate(()=>window.X),'링크에 담긴 장소 이름은 글자로만 쓴다');
 await p.goto('about:blank');await go(p,'/');const s0=await p.innerText('#src');await find(p,'해운대역');await p.keyboard.press('Enter');await p.waitForFunction(()=>/해운대/.test(document.querySelector('#sub').textContent));ok(/해운대/.test(await p.innerText('#src')),'출처가 새 동네로');await p.click('#gps');await p.waitForFunction(()=>/강남/.test(document.querySelector('#sub').textContent));ok(await p.innerText('#src')==s0,'내 위치를 지우면 출처도 돌아온다');
 await find(p,'뚝섬역');await p.keyboard.press('Enter');await p.waitForFunction(()=>/뚝섬/.test(document.querySelector('#sub').textContent));await p.click('#q');const c=await p.context().newCDPSession(p);
 for(const [L,w] of[[['ㅅ','서','성'],'성'],[['ㅅ','수'],'수']]){for(const t of L){await c.send('Input.imeSetComposition',{text:t,selectionStart:1,selectionEnd:1});await p.waitForTimeout(40)}await c.send('Input.insertText',{text:w})}await p.waitForTimeout(500);ok(await p.inputValue('#q')=='성수','한글 조합이 끊기지 않는다 '+await p.inputValue('#q'))}),
job('가게 창',async er=>{const p=await open({viewport:{width:390,height:844}},er);await go(p,'/seongsu/#1600');await p.click('#rec');await p.waitForTimeout(500);const u=p.url();await p.locator('.paper').first().click();await p.waitForTimeout(500);if(O)await p.screenshot({path:O+'/shop.png'});
 const a=await p.$$eval('.act a',x=>x.map(y=>y.href));ok(/map\.kakao\.com\/link\/to\/.+,37\.\d+,127\.\d+$/.test(a[0]),a[0]);ok(/\/seongsu\/shop\//.test(a[1]),a[1]);ok(/genrank\.com\/ko-kr\/e\/.+/.test(a[2]),a[2]);
 const t=await p.locator('#plan time').allInnerTexts();ok(t[0]=='15:00'&&t[2]=='16:00','시각 '+t);
 await p.click('#alm');ok(await p.locator('#alarm-bar').isVisible(),'일어날 때 알람 켜짐');
 const name=await p.innerText('#goin h2');await p.locator('.act a',{hasText:'자세히'}).click();await p.waitForURL(/shop/);ok(await p.locator('#alarm-bar').isVisible(),'자세히 쪽에서도 알람 이어짐');
 await p.goBack();await p.waitForTimeout(400);ok(await p.locator('#go').isVisible()&&await p.innerText('#goin h2')==name,'돌아오면 가게 창이 열려 있음');await p.click('#alarm-stop');ok(await p.locator('#alarm-bar').isHidden(),'알람 끄기');
 await p.click('#send');await p.waitForTimeout(100);const m=await copied(p);ok(/들렀다가 16:00까지 성수역으로 갈게 http.+#1600$/.test(m),m);
 await p.goBack();await p.waitForTimeout(200);ok(p.url()==u&&await p.locator('#go').isHidden()&&await p.locator('#list.wall').count(),'뒤로 가기는 창만 닫음');
 await p.locator('.paper').nth(1).click();await p.waitForTimeout(200);await p.context().clock.setFixedTime(new Date('2026-12-27T15:06:00+09:00'));await p.waitForFunction(()=>document.querySelector('#plan time').textContent=='15:06',null,{timeout:7000}).catch(()=>ok(0,'창을 열어 두면 시각이 안 바뀜'))}),
...[360,390].map(w=>job('떼기 '+w,async er=>{const p=await open({viewport:{width:w,height:800}},er);await go(p,'/gangnam/#1545');await p.click('#rec');const n=await p.locator('.drop').count(),gone=await p.locator('#list b').first().innerText();ok(n>3,'떼기');
 await p.locator('.drop').first().click();ok(await p.locator('.drop').count()==n-1&&await p.locator('#go').isHidden(),'떼면 그 종이만 떨어짐');await p.reload();ok(await p.locator('.drop').count()==n-1,'새로 고쳐도 뗀 채');
 await p.locator('#tabs button').nth(1).click();ok(!await p.locator('.back').count()&&/싫은 곳은/.test(await p.innerText('#pick')),'카페는 그대로');await p.locator('#tabs button').nth(0).click();if(O)await p.screenshot({path:`${O}/pick-${w}.png`});
 await p.locator('#pick .pri').click();await p.waitForTimeout(150);const m=await copied(p);ok(new RegExp(`밥집 ${n-1}곳이야. 하나 골라 줘 http.+#1545~`).test(m),m);
 const r=await open({viewport:{width:w,height:800}},er);await r.goto(m.match(/http\S+/)[0]);const L=await r.locator('#list b').allInnerTexts();ok(L.length==n-1&&!L.includes(gone)&&!await r.locator('.drop').count()&&await r.locator('#tabs').isHidden(),'받은 사람은 남은 곳만 '+L.length);ok(await r.evaluate(()=>{const b=document.querySelector('#box').getBoundingClientRect();return b.top<innerHeight/2}),'받은 사람에게 목록부터 보임');if(O)await r.screenshot({path:`${O}/got-${w}.png`});
 await r.locator('.paper').first().click();await r.waitForTimeout(200);ok(await r.locator('#go').isVisible(),'받은 곳에서 하나 고르기');await r.goBack();await r.waitForTimeout(200);ok(await r.locator('#list b').count()==n-1,'닫아도 그대로');await r.locator('#pick button').click();await r.waitForTimeout(400);ok(!r.url().includes('~')&&await r.locator('.drop').count()==n,'전체 보기');
 await go(r,'/gangnam/#35~zzzz');ok(/목록에 없어요/.test(await r.innerText('#pick')),'없어진 가게 안내');
 while(await p.locator('.drop').count())await p.locator('.drop').first().click();ok(/다 뗐어요/.test(await p.innerText('#pick'))&&!await p.locator('#pick .pri').count(),'다 떼면 보내기 없음');await p.locator('#pick [data-a=undo]').click();ok(await p.locator('.drop').count()==n,'다시 붙이기');ok(await wide(p),'벽 가로 넘침 '+w)})),
// 진짜 폰처럼 열었을 때 떨어진 종이가 화면을 넓히지 않고, 종이 글자가 12px 아래로 작아지지 않는다
...['Pixel 7','iPhone SE'].map(n=>job(n,async er=>{const p=await open(devices[n],er),w=devices[n].viewport.width;for(const s of['euljiro3ga','seomyeon']){await go(p,`/${s}/#90`);await p.locator('#rec').tap();for(const i of[0,1]){await p.locator('#tabs button').nth(i).tap();ok(await fits(p),`종이 글자 ${n} ${s} ${i}`)}}
 await p.locator('.drop').nth(2).tap();for(const t of[250,600]){await p.waitForTimeout(t);ok(await p.evaluate(()=>innerWidth)==w,'떨어진 종이가 화면을 넓힘 '+n)}await p.locator('.paper').first().tap();await p.waitForTimeout(300);ok(await p.evaluate(()=>innerWidth)==w,'가게 창이 화면 밖으로 나감 '+n)}))
].map(f=>f()));
const c=await b.newContext({javaScriptEnabled:false}),p=await c.newPage();
for(const u of['jamsil/','hongdae/','itaewon/','yeouido/','snu/','nowon/','gosok/','gangnam/','seongsu/','jongno3ga/','euljiro3ga/','sinchon/','konkuk/','seomyeon/','haeundae/','cafe/','dining/','report/','q/places-cafes--seoul-gangnam/','q/places-dining--seoul-seongdong/']){
 const r=await p.goto(`${U}/${u}`);ok(r.ok()&&/출처:/.test(await p.content()),'스크립트 없이 '+u);
}
for(const u of['jamsil','hongdae','itaewon','yeouido','snu','nowon','gosok','gangnam','seongsu','jongno3ga','euljiro3ga','sinchon','konkuk','seomyeon','haeundae']){
 ok((await p.request.get(`${U}/og/${u}.png`)).ok(),'그림 '+u);
}
await b.close();console.log(bad?`실패 ${bad}`:'모두 통과');process.exit(bad?1:0)})()
