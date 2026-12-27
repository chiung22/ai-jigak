// 일어날 때 알람. 모든 쪽에서 같이 쓴다. 다른 쪽으로 옮기거나 새로 고쳐도 이어지게 이 기기에만 적어 둔다.
(()=>{
const K='jigak_alarm';let a=null,t=null,ac=null,bar=null,txt=null;
const read=()=>{try{return JSON.parse(localStorage.getItem(K))}catch{return null}},write=()=>{try{localStorage.setItem(K,JSON.stringify(a))}catch{}};
const wake=()=>{try{ac??=new(window.AudioContext||webkitAudioContext)();ac.resume()}catch{}};
const beep=()=>{try{wake();const n=ac.currentTime;for(let i=0;i<3;i++){const o=ac.createOscillator(),g=ac.createGain(),s=n+i*.22;o.frequency.setValueAtTime(880,s);g.gain.setValueAtTime(.3,s);g.gain.exponentialRampToValueAtTime(.001,s+.18);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+.19)}navigator.vibrate?.([200,100,200,100,200])}catch{}};
function show(text,role){
 if(!bar){
  const c=document.createElement('style');c.textContent='#alarm-bar{position:fixed;top:0;left:0;right:0;z-index:7;background:#1b1413;color:#fff;padding:9px 16px;border-bottom:2px solid #d81e1e}#alarm-bar[hidden]{display:none}#alarm-bar>div{max-width:640px;margin:auto;display:flex;align-items:center;gap:10px;justify-content:space-between}#alarm-bar strong{font-size:14.5px;line-height:1.3;word-break:keep-all}#alarm-bar button{flex:none;min-height:44px;padding:0 12px;border:0;border-radius:2px;background:#d81e1e;color:#fff;font:700 13px/1 inherit;font-family:inherit;cursor:pointer}#alarm-bar button:focus-visible{outline:3px solid #fff}';
  bar=document.createElement('aside');bar.id='alarm-bar';bar.innerHTML='<div><strong id="alarm-txt"></strong><button type="button" id="alarm-stop">알람 끄기</button></div>';
  document.head.append(c);document.body.prepend(bar);txt=bar.querySelector('strong');bar.querySelector('button').addEventListener('click',stop);
 }
 if(txt.getAttribute('role')!=role)txt.setAttribute('role',role);
 if(txt.textContent!=text)txt.textContent=text;
 bar.hidden=false;document.body.style.paddingTop=bar.offsetHeight+'px';
}
function hide(){clearInterval(t);t=null;a=null;if(bar)bar.hidden=true;document.body.style.paddingTop=''}
let old; // 울린 뒤에 끈 알람. 끄자마자 그 가게가 '지각'으로 바뀌지 않게 이 화면에서만 기억한다
function stop(){old=a?.rung?a:null;hide();try{localStorage.removeItem(K)}catch{}}
function end(){ // 끌 때까지 3초마다, 많아야 열 번 울린다
 clearInterval(t);const c=a.st.charCodeAt(a.st.length-1)-44032,j=c%28,go=`${a.st}${c>=0&&c<11172&&j&&j!=8?'으로':'로'} 출발할 시각이에요.`,now='지금 일어나세요! '+go;show(now,'alert');if(a.rung)return;
 a.rung=1;write();beep();let n=1;t=setInterval(()=>{beep();if(++n>=10)clearInterval(t)},3000);
 try{if(Notification.permission=='granted')new Notification('지금 일어나세요!',{body:`${a.name}에서 ${go}`})}catch{}
}
function tick(){const s=Math.ceil((a.end-Date.now())/1000);if(s<=0)return end();show(`${a.name} · 일어날 때까지 ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`,'timer')}
function run(){clearInterval(t);t=setInterval(tick,1000);tick()}
function sync(){const x=read();if(!x||!(Date.now()-x.end<6e5)){if(x)stop();else hide();return}a=x;run()}
window.jigakAlarm={start(name,st,min){wake();a={name,st,end:Date.now()+Math.max(1,min)*6e4};write();run();try{if(Notification.permission=='default')Notification.requestPermission()}catch{}},on:(name,st)=>{const x=a||old;return x&&x.name==name&&x.st==st?x.end:0},height:()=>bar&&!bar.hidden?bar.offsetHeight:0};
sync();
addEventListener('pageshow',e=>e.persisted&&sync());addEventListener('storage',e=>e.key==K&&sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&a&&!a.rung)tick()});
addEventListener('pointerdown',()=>a&&wake());
})();
