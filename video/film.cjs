// 시연 영상을 찍는다. 실제 site/를 브라우저로 열어 눌러 가며 녹화하고, 소리는 화면에서 난 시각에 맞춰 만들어 붙인다.
// node video/film.cjs [나올 폴더]   (playwright와 ffmpeg가 있어야 한다)
const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=path.join(__dirname,'../site'),OUT=process.argv[2]||path.join(require('os').tmpdir(),'ai-jigak-film'),F=OUT+'/f';fs.rmSync(F,{recursive:true,force:true});fs.mkdirSync(F,{recursive:true});
const L=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/late.json'),'utf8')),W=67,stay=p=>p[1]?30:15;
const G=L.areas.find(a=>a.st=='성수역'),A=G.p.find(p=>p[0]=='성수명당'),NOW='2026-12-27T16:10:00+09:00',LEFT=50,ME='뚝섬역';
if(!A?.[7])throw Error('이번 주 답에 영상에 쓴 가게가 없다. 다른 가게로 바꿔야 한다.');
const all=L.areas.slice(0,8).flatMap(a=>a.p),far=all.filter(p=>p[5]>W*10).length; // 통계는 앱과 같이 처음 고른 8개 역만
const T={html:'text/html; charset=utf-8',js:'text/javascript',png:'image/png',svg:'image/svg+xml'},wait=t=>new Promise(r=>setTimeout(r,t));
const STAGE=`<!DOCTYPE html><meta charset=utf-8><link href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@500;700&display=block" rel=stylesheet><style>
*{box-sizing:border-box}html,body{overflow:clip!important}body{margin:0;width:1080px;height:1920px;background:#fff;color:#1b1413;font-family:"Black Han Sans";overflow:hidden;position:relative;word-break:keep-all}
#cap{position:absolute;left:70px;right:70px;top:150px;height:230px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:92px;line-height:1.14;white-space:pre-line;z-index:3}#cap mark{background:#d81e1e;color:#fff;padding:4px 20px 0;-webkit-box-decoration-break:clone}
#cap.in,.pop{animation:pop .28s cubic-bezier(.2,.9,.3,1)}@keyframes pop{from{transform:translateY(34px);opacity:0}}
#ph{position:absolute;left:168px;top:410px;width:744px;height:1412px;border-radius:52px;overflow:hidden;outline:16px solid #1b1413;border:2px solid #1b1413;background:#fff;transform-origin:50% 0;transition:transform .45s cubic-bezier(.2,.8,.2,1)}#ph.zoom{transform:scale(1.3)}#ph.off{transform:translateY(1600px)}
iframe{width:390px;height:740px;border:0;transform:scale(1.9);transform-origin:0 0}
.card{position:absolute;inset:0;display:none;flex-direction:column;justify-content:center;padding:0 80px 160px;z-index:5;background:#1b1413;color:#fff}.card.on{display:flex}
#c1 b{font-weight:400;font-size:330px;line-height:.95;letter-spacing:-8px}#c1 p,#c2 p{font-size:92px;line-height:1.18;margin:0;white-space:pre-line}
#c2{background:#fff;color:#1b1413}#say{margin:56px 0 0;padding:46px 48px;background:#f0ebe9;border-radius:12px 48px 48px 48px;font:500 60px/1.45 "Noto Sans KR"}#say small{display:block;margin-bottom:12px;font-size:38px;font-weight:700;color:#5b504e}
#st{position:absolute;left:50%;top:1230px;padding:22px 52px 12px;border:16px solid #d81e1e;color:#d81e1e;font-size:180px;line-height:1.1;white-space:nowrap;background:#fff;transform:translateX(-50%) rotate(-9deg);opacity:0}#st.on{opacity:1;animation:slam .16s cubic-bezier(.5,0,1,.6)}@keyframes slam{from{transform:translateX(-50%) rotate(-9deg) scale(2.6);opacity:0}}
#c3{background:#d81e1e}#c3 p{font-size:84px;line-height:1.2;margin:0}#c3 b{font-weight:400;font-size:300px;line-height:1.02;letter-spacing:-6px}
#c4{background:#d81e1e;text-align:center}#c4 h1{font-weight:400;font-size:190px;line-height:1.06;margin:0}#c4 p{font:700 54px/1.5 "Noto Sans KR";margin:52px 0 0}#c4 u{display:block;margin-top:60px;font-size:86px;text-decoration:none;background:#fff;color:#1b1413;padding:26px 0 18px}#c4 small{font:500 38px/1.6 "Noto Sans KR";margin-top:44px}
#msg{position:absolute;right:70px;top:900px;width:800px;padding:44px 48px;background:#1b1413;color:#fff;border-radius:48px 48px 12px 48px;font:700 54px/1.4 'Noto Sans KR';z-index:4;box-shadow:0 0 0 14px #fff;display:none}#msg.on{display:block;animation:pop .28s cubic-bezier(.2,.9,.3,1)}
#f{position:absolute;left:1000px;top:2050px;width:84px;height:84px;margin:-42px;border-radius:50%;background:#1b141355;border:6px solid #fff;box-shadow:0 0 0 3px #1b141399;z-index:4;pointer-events:none;transition:transform .12s}#f.d{transform:scale(.72)}#f.go{transition:left .42s,top .42s,transform .12s}
</style><div id=cap></div><div id=ph class=off><iframe name=a src="/"></iframe></div>
<div class="card" id=c1><p>성수역 5시 약속.</p><b>4:10</b><p>너무 일찍 나왔다.</p></div>
<div class=card id=c2><p>AI한테\n맛집을 물었다.</p><div id=say><small></small><span></span></div><div id=st></div></div>
<div class=card id=c3><p>8개 역 AI 추천 가게</p><p id=n1></p><b id=n2></b><p>걸어서 10분 밖.</p></div>
<div class=card id=c4><h1>AI 말대로<br>가면 지각</h1><u>ai-jigak.vercel.app</u><p>가입 없이 바로 열려요<br>전국 어디서나, 매주 새 AI 추천</p><small>출처 GenRank.com</small></div><div id=msg></div><div id=f></div>`;
const srv=http.createServer((q,s)=>{let p=decodeURI(q.url.split(/[?#]/)[0]);if(p=='/stage'){s.setHeader('content-type',T.html);return s.end(STAGE)}if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)){s.statusCode=404;return s.end()}s.setHeader('content-type',T[f.split('.').pop()]||'text/plain');s.end(fs.readFileSync(f))}).listen(0,async()=>{
const U='http://127.0.0.1:'+srv.address().port,b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--lang=ko-KR'],env:{...process.env,LANG:'ko_KR.UTF-8',LANGUAGE:'ko'}}),x=await b.newContext({viewport:{width:1080,height:1920},locale:'ko-KR',timezoneId:'Asia/Seoul'}),snd=[];
await x.addInitScript(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{top.sent=d}})});
await x.exposeBinding('__snd',(_,k,d)=>{snd.push([Date.now()/1000+d,k])});
await x.addInitScript(()=>{const v=AudioParam.prototype.setValueAtTime;AudioParam.prototype.setValueAtTime=function(a,t){this.first??=a;return v.call(this,a,t)};const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(t=0){window.__snd(this.frequency.first>500?'beep':'thud',Math.max(0,t-this.context.currentTime));return s.call(this,t)}});
const p=await x.newPage();let bad=0;p.on('pageerror',e=>{bad++;console.log('에러',e.message)});
await p.clock.install({time:new Date(NOW)});await p.goto(U+'/stage');await p.evaluate(()=>document.fonts.ready);const a=p.frame('a');await a.waitForSelector('#over text');await wait(700);
// 자막의 지각 시간도 앱이 실제로 재는 값을 쓴다
const spot=(await(await fetch(U+'/spots.json')).json()).find(x=>x[0]==ME);
const late=await a.evaluate(async([P,M,n,k])=>{const p=(await jigakMap.make(P,M)).p.find(x=>x[0]==n);return Math.ceil((p[11]+p[5])/67+(p[1]?30:15)-k)},[[G.lat,G.lng,G.st],[spot[1],spot[2],ME],A[0],LEFT]);if(late<5)throw Error('지각 장면에 쓸 가게가 안 늦는다 '+late);
await p.evaluate(([m,q,l,n,k])=>{document.querySelector('#say small').textContent=m;document.querySelector('#say span').textContent=q;st.textContent=l+'분 지각';n1.textContent=n+'곳 중';n2.textContent=k+'곳'},[A[7][0],A[7][1],late,all.length,far]);
const cap=t=>p.evaluate(t=>{cap.innerHTML='<div>'+t.replace(/\*(.+?)\*/g,'<mark>$1</mark>')+'</div>';cap.classList.remove('in');cap.offsetWidth;cap.classList.add('in')},t),card=i=>p.evaluate(i=>{for(const c of document.querySelectorAll('.card'))c.classList.toggle('on',c.id==i)},i),mark=k=>snd.push([Date.now()/1000,k]);
const to=async(x,y)=>{await p.evaluate(([x,y])=>{f.classList.add('go');f.style.left=x+'px';f.style.top=y+'px'},[x,y]);await wait(470)};
// 화면 속 폰은 1.9배로 키운 창이라 누를 자리를 직접 셈한다
const box=l=>l.evaluate(e=>{const r=e.getBoundingClientRect();return{x:170+r.left*1.9,y:412+r.top*1.9,width:r.width*1.9,height:r.height*1.9}});
const tap=async l=>{const r=await box(l),c=[r.x+r.width/2,r.y+r.height/2];await to(...c);await p.evaluate(()=>f.classList.add('d'));mark('tap');await p.mouse.click(...c);await wait(130);await p.evaluate(()=>f.classList.remove('d'))};
const scroll=async(y,ms)=>{await a.evaluate(([y,ms])=>new Promise(r=>{const s=scrollY,n=Math.round(ms/16);let i=0;const g=()=>{const k=++i/n,e=k<.5?2*k*k:1-(2-2*k)**2/2;scrollTo(0,s+(y-s)*e);k<1?requestAnimationFrame(g):r()};g()}),[y,ms])};
const zoom=v=>p.evaluate(v=>ph.classList.toggle('zoom',!!v),v);
const cdp=await x.newCDPSession(p),fr=[];cdp.on('Page.screencastFrame',e=>{fr.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})});
await card('c1');await wait(250);await cdp.send('Page.startScreencast',{format:'jpeg',quality:93,maxWidth:1080,maxHeight:1920});const t0=Date.now()/1000;
await wait(1900);await card('c2');mark('tap');await wait(2500);await p.evaluate(()=>st.classList.add('on'));await wait(120);mark('slam');await wait(1400);
const big=()=>a.innerText('#big'),done=()=>a.waitForFunction(()=>/지각|제시간/.test(document.querySelector('#big').textContent)),type=async(at,t)=>{await tap(a.locator(at));await a.locator(at).fill('');for(let i=1;i<=t.length;i++){await a.locator(at).fill(t.slice(0,i));mark('tap');await wait(140)}await a.waitForSelector('#hits:not([hidden])');await wait(250);await tap(a.locator('#hits button').first());await wait(60);await done()};
await cap('*약속 장소*와\n시간만 넣으면');await card('');await p.evaluate(()=>ph.classList.remove('off'));await wait(700);
await type('#pl',G.st);await wait(350);await tap(a.locator('#at'));await a.locator('#at').fill('17:00');await a.locator('#at').blur();await wait(600);const T1=await a.getAttribute('#dial','aria-valuenow'),big1=await big();
await p.evaluate(()=>f.style.opacity=0);await cap('*지각*할 가게는\n빨간 ×');mark('slam');await zoom(1);await wait(2100);await zoom(0);await wait(350);await p.evaluate(()=>f.style.opacity=1);
await cap('*내 위치*에서\n들렀다 가는 길로');await type('#q',ME);await p.evaluate(()=>f.style.opacity=0);const big2=await big();await wait(1700);await p.evaluate(()=>f.style.opacity=1);
await cap('쓰던 *AI 답*을\n붙여 넣으면');await scroll(240,400);await tap(a.locator('#ask'));await wait(450);
await tap(a.locator('#demo'));await a.waitForSelector('#zlist');await p.evaluate(()=>f.style.opacity=0);await cap('가게마다 *지각 도장*\n바로 찍힌다');await wait(1900);await p.evaluate(()=>f.style.opacity=1);
await cap('*제시간*에 갈 곳만\n추천 받고');await a.locator('#zout [data-a=rec]').scrollIntoViewIfNeeded();await wait(250);await tap(a.locator('#zout [data-a=rec]'));await a.waitForSelector('.paper');await wait(1600);
await cap('*싫은 곳*은\n떼고');for(let i=0;i<3;i++){await tap(a.locator('.drop').nth(1));await wait(420)}
await cap('남은 곳만\n*보내면*');await tap(a.locator('#pick .pri'));await wait(150);const sent=await p.evaluate(()=>top.sent);if(!sent){await p.screenshot({path:OUT+'/fail.png'});throw Error('보내기가 안 됐다')}await p.evaluate(t=>{msg.textContent=t;msg.classList.add('on');f.style.opacity=0},sent.text);await wait(2000);
// 받은 사람의 폰: 보낸 사람이 넣은 것은 남아 있지 않다
await a.evaluate(()=>sessionStorage.clear());await a.goto(sent.url.replace(/#/,'?got#'));await a.waitForSelector('.paper');await cap('받은 사람은\n*하나만* 고른다');await p.evaluate(()=>{msg.classList.remove('on');f.style.opacity=1});await wait(1100);
await tap(a.locator('.paper').first());await wait(250);await to(1000,1500);await cap('길과 *시각*이\n나온다');await wait(2200);const sheet=await a.innerText('#go');
await cap('일어날 때\n*알람*까지');await tap(a.locator('#alm'));await wait(1300);const m=+(await a.innerText('#alarm-txt')).match(/(\d+):\d\d$/)[1]+1;
await cap('*'+m+'분 뒤*');await p.evaluate(()=>f.style.opacity=0);await zoom(1);await p.clock.fastForward(m*60000);await wait(2100);const bar=await a.innerText('#alarm-txt');await a.evaluate(()=>document.querySelector('#alarm-stop').click());const quiet=Date.now()/1000;await zoom(0);
// 전국 어디든. 넣는 데 걸리는 화면은 다른 카드로 가리지 않고 그대로 보여 준다
await a.evaluate(()=>{sessionStorage.clear();localStorage.clear()});await a.goto(U+'/?again');await a.waitForSelector('#over text');await p.evaluate(()=>f.style.opacity=1);await cap('*전국* 어디든\n약속 장소만 넣으면');await wait(300);await type('#pl','동래역');await p.evaluate(()=>f.style.opacity=0);const big3=await big();await wait(1200);await cap('AI 추천이 없으면\n*가까운 가게*로');await p.evaluate(()=>f.style.opacity=1);await scroll(170,400);await tap(a.locator('#rec'));await wait(2100);
if(T1!=LEFT||!/지금 일어나세요/.test(bar)||!/^가까운 가게/.test(big3))throw Error('찍는 중에 어긋남 '+[T1,bar,big3]);
const cut=Date.now()/1000;await card('c3');mark('slam');await wait(3100);await card('c4');mark('slam');await wait(3000);await cdp.send('Page.stopScreencast');const t1=Date.now()/1000;await b.close();srv.close();
console.log({sent:sent.text+' '+sent.url,T1,big1,big2,big3,late,sheet:sheet.split('\n').slice(0,8).join(' / '),bar,errors:bad,frames:fr.length,sec:+(t1-t0).toFixed(1),fps:+(fr.length/(t1-t0)).toFixed(1)});
let list='';fr.forEach(([t,j],i)=>{const n=String(i).padStart(5,'0')+'.jpg';fs.writeFileSync(F+'/'+n,j);list+=`file '${n}'\nduration ${Math.max(.004,(fr[i+1]?.[0]??t1)-(i?t:t0)).toFixed(4)}\n`});fs.writeFileSync(F+'/list.txt',list+`file '${String(fr.length-1).padStart(5,'0')}.jpg'\n`);
// 소리: 초침, 도장, 누르는 소리, 알람. 모두 여기서 만든다.
const R=44100,N=Math.ceil((t1-t0)*R),w=new Float32Array(N),put=(t,len,g)=>{const s=Math.floor(t*R);for(let i=0;i<len*R&&s+i<N;i++)if(s+i>=0)w[s+i]+=g(i/R)};let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/1073741823-1;
const bell=snd.find(s=>s[1]=='beep')?.[0]-t0||1e9;
for(let i=0;i*.5<t1-t0;i++){const t=i*.5,v=t>bell-.1&&t<quiet-t0?0:.13;put(t,.05,u=>v*Math.exp(-u*110)*(Math.sin(2*Math.PI*(i%2?1500:2100)*u)+.5*rnd()))}
for(const[k,n]of snd){const t=k-t0;if(n=='thud')put(t,.16,u=>.34*Math.exp(-u*26)*Math.sin(2*Math.PI*(48*u+122*(1-Math.exp(-u*18))/18)));
 if(n=='slam')put(t,.5,u=>.85*Math.exp(-u*11)*Math.sin(2*Math.PI*(42*u+120*(1-Math.exp(-u*22))/22))+.35*Math.exp(-u*60)*rnd());
 if(n=='tap')put(t,.04,u=>.2*Math.exp(-u*120)*Math.sin(2*Math.PI*900*u));if(n=='beep'&&k<quiet)put(t,.18,u=>.32*Math.min(1,u*300)*Math.exp(-u*14)*Math.sin(2*Math.PI*880*u))}
const wav=Buffer.alloc(44+N*2);wav.write('RIFF');wav.writeUInt32LE(36+N*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(R,24);wav.writeUInt32LE(R*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(N*2,40);for(let i=0;i<N;i++)wav.writeInt16LE(Math.round(Math.tanh(w[i]*1.2)*32000),44+i*2);fs.writeFileSync(F+'/a.wav',wav);
execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-i',F+'/list.txt','-i',F+'/a.wav','-vf','fps=30,format=yuv420p','-c:v','libx264','-crf','19','-preset','veryfast','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',OUT+'/ai-jigak.mp4']);
execFileSync('ffmpeg',['-y','-loglevel','error','-i',OUT+'/ai-jigak.mp4','-vf','fps=2/3,scale=300:-1,tile=9x4:padding=6','-frames:v','1',OUT+'/sheet.png']);
console.log(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,duration','-of','csv=p=0',OUT+'/ai-jigak.mp4']).toString())});
