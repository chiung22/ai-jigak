"""src.html과 data/late.json으로 site/에 정적 페이지를 만든다.
홈(/), 역 15곳, 카테고리 2곳(/cafe/, /dining/), 8개 역 리포트(/report/), 질문 30곳(/q/.../), 가게별 페이지(/<역>/shop/.../).
모든 통계·비교 수치는 data/late.json에서 100% 동적 계산한다(하드코딩 없음)."""
import html,json,math,os,re,statistics,urllib.parse
URL='https://ai-jigak.vercel.app'
AT={'seoul-gangnam':'gangnam','seoul-seongdong':'seongsu','seoul-jongno':'jongno3ga','seoul-jung':'euljiro3ga','seoul-seodaemun':'sinchon','seoul-gwangjin':'konkuk','busan-seomyeon':'seomyeon','busan-haeundae':'haeundae','seoul-songpa':'jamsil','seoul-mapo':'hongdae','seoul-yongsan':'itaewon','seoul-yeongdeungpo':'yeouido','seoul-gwanak':'snu','seoul-nowon':'nowon','seoul-seocho':'gosok'}
D=json.load(open('data/late.json',encoding='utf-8')); SRC=open('src.html',encoding='utf-8').read()
ALL=sorted(D['areas'],key=lambda o:list(AT).index(o['slug']))
AREAS=ALL[:8] # 통계는 처음 고른 8개 역만 낸다. 나머지는 구 전체를 물은 답이라 역 하나에서 재면 먼 곳이 부풀려진다. 추천에는 모두 쓴다
# 지각 = 왕복 걷는 시간 + 머무는 시간 - 남은 시간 (SPARE=0: 제시간에 도착 가능한 곳을 지각으로 찍지 않음)
REF=45 # 첫 화면은 약속 45분 전. 밥집도 카페도 나오는 시간이다
late=lambda p,T=REF,meal=30:math.ceil(2*p[5]/67+(meal if p[1] else 15)-T)
WALK_M=lambda p:math.ceil(p[5]/67)
e=html.escape
WEEK_KO=f"{int(D['week'][:4])}년 {int(D['week'][5:7])}월 {int(D['week'][8:])}일 주"
WEEK_SHORT=f"{int(D['week'][5:7])}월 {int(D['week'][8:])}일 주"

def badge(l):
    if l>0: return f'{l}분 지각'
    if l==0: return '딱 맞음'
    if l>=-3: return f'{-l}분 아슬'
    return f'{-l}분 여유'

def assign_shop_slugs():
    for o in ALL:
        used=set()
        for p in o['p']:
            base=re.sub(r'[^0-9a-z가-힣_-]+','-',p[8].lower()).strip('-') or 'shop'
            slug=base if base not in used else f'{base}-{"dining" if p[1] else "cafe"}'
            n=2
            while slug in used: slug=f'{base}-{n}'; n+=1
            used.add(slug)
            if len(p)==9: p.append(slug)
            else: p[9]=slug

assign_shop_slugs()

def stats():
    rows=[]
    tot_c=tot_d=c10=d10=tot_near=flips10=0
    ai1_d=[]; ai2p_d=[]
    for o in AREAS:
        cs=[p for p in o['p'] if p[1]==0]; ds=[p for p in o['p'] if p[1]==1]
        # 보통 가게(도로 670m = 걸어서 10분에 맞춘 직선거리)와 동일한 670m(10분) 기준으로 카페·밥집을 비교한다.
        c_out=sum(p[5]>670 for p in cs)
        d_out=sum(p[5]>670 for p in ds)
        near=o.get('near',0)
        flips=0
        for p in o['p']:
            if math.hypot(p[2],p[3])<=670 and p[5]>670: flips+=1
            if p[4]==1: ai1_d.append(p[5])
            else: ai2p_d.append(p[5])
        tot_c+=len(cs); tot_d+=len(ds); c10+=c_out; d10+=d_out; tot_near+=near; flips10+=flips
        all_n=len(cs)+len(ds); all_out=c_out+d_out
        rows.append({'o':o,'at':AT[o['slug']],'near':near,'all':all_n,'all_out':all_out,'all_pct':round(all_out/all_n*100) if all_n else 0,'c':len(cs),'c_out':c_out,'c_pct':round(c_out/len(cs)*100) if cs else 0,'d':len(ds),'d_out':d_out,'d_pct':round(d_out/len(ds)*100) if ds else 0,'flips':flips})
    med=lambda a:round(statistics.median(a)) if a else 0
    top_all=sorted(rows,key=lambda r:(-r['all_pct'],-r['all_out']))[:3]
    tot=tot_c+tot_d; out_all=c10+d10
    return {'rows':rows,'tot_c':tot_c,'tot_d':tot_d,'tot':tot,'out_all':out_all,'out_pct':round(out_all/tot*100) if tot else 0,'c10':c10,'c_pct':round(c10/tot_c*100) if tot_c else 0,'d10':d10,'d_pct':round(d10/tot_d*100) if tot_d else 0,'tot_near':tot_near,'flips10':flips10,'road_med':D.get('road_med',1.33),'road_max':D.get('road_max',3.9),'ai1_n':len(ai1_d),'ai1_med':med(ai1_d),'ai2p_n':len(ai2p_d),'ai2p_med':med(ai2p_d),'top_all':top_all}

ST=stats()

# 비율을 넘치지 않게 말로 옮긴다. 37%면 '세 곳 중 한 곳 넘게'. 주마다 값이 바뀌므로 문장에 직접 쓰지 않는다.
def share(k,n):
    N=('한','두','세','네','다섯')
    a,b=max(((a,b) for a,b in ((1,5),(1,4),(1,3),(2,5),(1,2),(3,5),(2,3),(3,4),(4,5)) if a*n<=k*b),key=lambda f:f[0]/f[1],default=(0,1))
    if not a or k==n: return f'{n}곳 중 {k}곳은'
    return f'{N[b-1]} 곳 중 {N[a-1]} 곳'+('은' if a*n==k*b else ' 넘게')
OUT=f'AI 추천 {share(ST["out_all"],ST["tot"])}'

def agree(polite=False):
    a,b=ST['ai1_med'],ST['ai2p_med']
    return 'AI 1곳만 추천한 집이 2곳 이상 함께 추천한 집보다 '+(('멉니다' if polite else '멀다') if a>b else ('가깝습니다' if polite else '가깝다') if a<b else ('멀지 않습니다' if polite else '멀지 않다'))

# README 첫 문단의 숫자도 화면과 같은 값으로 매번 다시 쓴다.
def readme(t):
    m=[(T,*meals(T)) for T in (60,REF,35)]
    line=(f'**약속 {LATE}합니다({m[1][2]}곳 중 {m[1][1]}곳, {m[1][3]}%). {m[0][0]}분 전이면 {m[0][3]}%, {m[2][0]}분 전이면 {m[2][3]}%입니다.** 밥 먹는 시간 30분을 두고 실제 길로 왕복한 시간입니다. '
        f'{len(AREAS)}개 역 걸어서 10분 안(도로 670m · 직선 약 {D["near_r"]}m)에 상가정보 기준 보통 가게가 {ST["tot_near"]:,}곳 있는데도, {OUT} 걸어서 10분 밖입니다'
        f'({ST["tot"]}곳 중 {ST["out_all"]}곳, {ST["out_pct"]}% — 카페 {ST["c10"]}/{ST["tot_c"]}곳 · 밥집 {ST["d10"]}/{ST["tot_d"]}곳). '
        f'직선거리로는 10분 안인데 실제 길(중앙 {ST["road_med"]}배)로 걸으면 10분 밖으로 밀리는 곳이 {ST["flips10"]}곳이고, '
        f'{agree(True)}(1곳만 {ST["ai1_n"]}곳 중앙 {ST["ai1_med"]}m, 2곳 이상 {ST["ai2p_n"]}곳 중앙 {ST["ai2p_med"]}m). ({WEEK_KO} 기준, 매주 새 AI 답으로 자동 갱신)')
    t,n=re.subn(r'(?m)^\*\*(?:\d+개 역 걸어서|약속 \d+분 전에 나서면).*$',lambda _:line,t); assert n==1
    return t

def head_meta(title,desc,path,og_img):
    return f'''<title>{e(title)}</title>
<meta name="description" content="{e(desc)}"><link rel="canonical" href="{URL}{path}"><link rel="icon" href="/icon.svg" type="image/svg+xml"><meta name="theme-color" content="#d81e1e">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="{URL}{path}"><meta property="og:image" content="{URL}{og_img}"><meta name="twitter:card" content="summary_large_image">'''

# 몇 분 전에 나서면 AI 추천 밥집 몇 곳이 지각인지. 앱과 같은 식(late)으로 센다
def meals(T,areas=None):
    ds=[p for o in (areas or AREAS) for p in o['p'] if p[1]]
    n=sum(late(p,T)>0 for p in ds)
    return n,len(ds),round(n/len(ds)*100) if ds else 0
LATE=f'{REF}분 전에 나서면 AI 추천 밥집 {share(*meals(REF)[:2])} 지각'

def late_bars():
    rows=''.join(f'<tr{" class=on" if T==REF else ""}><th scope="row">{T}분 전</th><td><i style="width:{pc}%"></i></td><td>{n}곳 지각 <b>{pc}%</b></td></tr>' for T in (60,50,45,40,35) for n,_,pc in (meals(T),))
    return f'<table class="bars"><caption>약속 몇 분 전에 나서느냐에 따라 지각하는 AI 추천 밥집 ({meals(REF)[1]}곳 중)</caption><tbody>{rows}</tbody></table>'

def station_table(cur_slug=None):
    def row(r):
        n,k,pc=meals(REF,[r['o']])
        cur=' aria-current="page"' if r['o']['slug']==cur_slug else ''
        return (f'<tr><td><a href="/{r["at"]}/"{cur}>{e(r["o"]["st"])}</a></td><td class="{"bad" if pc>=50 else ""}">{k}곳 중 {n}곳</td>'
            f'<td>{r["all"]}곳 중 {r["all_out"]}곳</td></tr>')
    return f'<div class="tbl-wrap"><table><thead><tr><th>역</th><th>{REF}분 전 지각 밥집</th><th>걸어서 10분 밖</th></tr></thead><tbody>{"".join(map(row,ST["rows"]))}</tbody></table></div>'

# 숫자가 나온 GenRank 질문으로 바로 가는 링크
def asked(kinds=(('cafes','카페'),('dining','맛집'))):
    return ' · '.join(f'<a href="https://www.genrank.com/ko-kr/q/places-{k}--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} {t} ↗</a>' for o in AREAS for k,t in kinds)

def fact_block(cur_slug=None):
    return (
        f'<section class="fact" id="fact" aria-labelledby="fact-h">'
        f'<h2 id="fact-h">{LATE}</h2>'
        f'<p>{len(AREAS)}개 역에서 AI가 추천한 밥집까지 실제 길로 걸어갔다 오는 시간을 쟀어요. 밥 먹는 시간은 30분으로 쳤어요.</p>'
        f'{late_bars()}'
        f'<p>가까운 데 가게가 없어서가 아니에요. 걸어서 10분 안에 보통 가게가 <strong>{ST["tot_near"]:,}곳</strong> 있는데도 AI가 추천한 카페와 밥집은 <strong>{ST["tot"]}곳 중 {ST["out_all"]}곳({ST["out_pct"]}%)</strong>이 10분 밖이에요. 역이 아니라 동네 이름으로 물은 답이라 먼 가게도 섞여 있어요. ({WEEK_KO})</p>'
        f'{station_table(cur_slug)}'
        f'<p class="asked">이 숫자가 나온 GenRank.com 원본 질문 {len(AREAS)*2}개: {asked()}</p>'
        f'<nav class="links" aria-label="모아보기">'
        f'<a href="/report/">어떻게 쟀는지 자세히</a>'
        f'<a href="/cafe/">AI 추천 카페 {ST["tot_c"]}곳</a>'
        f'<a href="/dining/">AI 추천 밥집 {ST["tot_d"]}곳</a>'
        f'</nav></section>'
    )

BARS_CSS='.asked{font-size:13.5px!important;line-height:2.1!important;margin:12px 0 0;color:#3a302e;word-break:keep-all}.asked a{color:var(--ink);font-weight:700;white-space:nowrap;text-decoration:underline;text-underline-offset:3px}.bars{table-layout:fixed}.bars caption{text-align:left;font-size:13px;color:#5b504e;margin:0 0 6px;word-break:keep-all}.bars th,.bars td{border:0!important;padding:4px 0!important;font-size:14px!important;color:var(--ink);text-align:left!important;white-space:nowrap}.bars th{width:58px}.bars td:last-child{width:112px;text-align:right!important}.bars i{display:block;height:20px;background:#e9a5a2;border-radius:2px}.bars .on i{background:var(--red)}.bars .on th,.bars .on td{font-weight:700}'

SUB_CSS='''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;700&display=swap">
<style>
:root{color-scheme:light;--red:#d81e1e;--ink:#1b1413;--ok:#0b5bd3}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.55 "Noto Sans KR","Apple SD Gothic Neo",sans-serif;overflow-x:clip}
h1,h2,.stamp,.big{font-family:"Black Han Sans","Apple SD Gothic Neo",sans-serif;font-weight:400}
.top{background:var(--red);color:#fff;padding:16px 16px 20px}.in{max-width:640px;margin:auto}
.crumb{margin:0 0 8px;font-size:13.5px}.crumb a{color:#fff;text-underline-offset:2px}
h1{font-size:clamp(26px,7.6vw,40px);line-height:1.1;margin:0 0 8px;word-break:keep-all;text-wrap:balance}
.lead{margin:0 0 8px;font-size:15px;color:#fff4f2;word-break:keep-all}
.src{margin:0;font-size:13.5px;color:#fff}.src a{color:#fff;font-weight:700;text-decoration:underline;text-underline-offset:3px}
main{padding:18px 16px 48px}
h2{font-size:23px;line-height:1.2;margin:24px 0 10px;word-break:keep-all}
.tbl-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 16px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:8px 5px;border-bottom:1px solid #dfd8d6;text-align:left;word-break:keep-all}
th{font-size:12px;color:#5b504e;border-bottom:2px solid var(--ink);white-space:nowrap}
td a{color:var(--ink);font-weight:700;text-underline-offset:2px}
'''+BARS_CSS+'''
td:first-child{overflow-wrap:anywhere;min-width:5.5em}
.num{text-align:right;white-space:nowrap}.bad{color:var(--red);font-weight:700}.good{color:var(--ok);font-weight:700}.tight{color:#9a5400;font-weight:700}
.quote{margin:14px 0;padding:12px 0;border-top:1px solid #d4ccc9;border-bottom:1px solid #d4ccc9;font-size:15px;word-break:keep-all}
.quote b{display:block;font-size:12.5px;color:#5b504e;margin-bottom:4px}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.acts a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:2px;font-weight:700;font-size:14.5px;text-decoration:none;border:2px solid var(--ink);color:var(--ink);background:#fff}
.acts a.pri{background:var(--red);border-color:var(--red);color:#fff}
.acts a.dark{background:var(--ink);color:#fff}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}
.chips a{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:2px solid var(--ink);border-radius:2px;color:var(--ink);font-weight:700;font-size:14px;text-decoration:none}
.note{font-size:13px;color:#5b504e;margin:24px 0 0;padding-top:14px;border-top:1px solid #dfd8d6;word-break:keep-all}.note a{color:inherit}
a:focus-visible{outline:3px solid var(--ok);outline-offset:2px}.top a:focus-visible{outline-color:#fff}
@media(max-width:359px){table{font-size:11.5px}th,td{padding:6px 2px}}
</style>'''

def sub_shell(title,desc,path,og_img,crumb_html,h1,lead,src_html,body_html):
    return f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{head_meta(title,desc,path,og_img)}
{SUB_CSS}</head><body>
<header class="top"><div class="in"><p class="crumb">{crumb_html}</p><h1>{e(h1)}</h1><p class="lead">{e(lead)}</p><p class="src">{src_html}</p></div></header>
<main><div class="in">{body_html}<p class="note">출처: <a href="{re.search(r'https://www[.]genrank[.]com/ko-kr/[^"]+',src_html)[0]}">GenRank.com</a> · {WEEK_KO} 측정. 실제 걷는 길은 OpenStreetMap·Overture Maps 기준 1분당 67m로 계산했습니다. 영업시간은 확인하지 않습니다. <a href="/">AI 말대로 가면 지각 첫 화면</a></p></div></main>
<script src="/alarm.js"></script></body></html>'''

# 첫 화면 바로 아래, GenRank에 저장된 실제 AI 답에 도장을 찍어 보인 예시. 한 AI가 "가게: 설명" 꼴로 한 말에서 지각과 제시간을 섞어 넷까지.
# 다른 지점 이야기일 수 있는, 동네나 길 이름이 든 말은 되도록 피한다
ELSE=re.compile(r'[가-힣]{2,}(동|구|로|길|역|읍|면)[\s,)에의·]|\d+길|\d{2,3}-\d')
def example(o):
    def pick(strict):
        G={}
        for p in o['p']:
            m=p[4] and p[7] and p[7][1] and re.match(re.escape(p[0])+r'\s*[:：—–]\s*(.{8,})',p[7][1])
            if m and not (strict and ELSE.search(m[1]+' ')): G.setdefault(p[7][0],[]).append((p,m[1]))
        best=[]
        for ai,L in G.items():
            bad=[x for x in L if late(x[0])>0]; good=[x for x in L if late(x[0])<=0]
            n=min(len(bad),max(2,4-len(good))); keep=bad[:n]+good[:4-n]
            best.append((bool(bad)and bool(good),len(keep),max(late(x[0]) for x in keep),ai,[x for x in L if x in keep]))
        return max(best,key=lambda x:x[:4]) if best else (False,0,0,'',[])
    a,b=pick(True),pick(False); _,n,_,ai,L=a if a[0] or not b[0] and a[1]>1 else b
    if not n: return '<section id="ex" hidden><button type="button" id="extry"></button></section>'
    row=lambda p,q:(f'<li class="{"" if late(p)>0 else "fine"}"><a class="row" href="/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/" data-go="{e(p[9])}"><span><b>{e(p[0])}</b><small>{e(q)}</small></span>'
        f'<span class="stamp{" tight" if -3<=late(p)<=0 else ""}">{badge(late(p))}</span></a></li>')
    return (f'<section id="ex" aria-labelledby="ex-h"><h2 id="ex-h">AI 답을 붙여 넣으면<br>지각 도장이 찍혀요</h2>'
        f'<p>{e(ai)}의 {e(o["q"])} 맛집·카페 답에서 {n}곳. {e(o["st"])} 약속 {REF}분 전에 나설 때예요.</p>'
        f'<ul id="exl">{"".join(row(*x) for x in L)}</ul>'
        f'<p class="asked">이 답이 나온 GenRank.com 원본 질문: '
        f'<a href="https://www.genrank.com/ko-kr/q/places-cafes--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 카페 ↗</a> · '
        f'<a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 맛집 ↗</a></p>'
        f'<p class="tip">가게를 누르면 가는 길과 가게별 전용 페이지·GenRank 원본 출처가 나와요. 제시간에 갈 수 있는 곳은 일어날 시각에 알람을 맞추고 친구에게 보낼 수 있어요.</p>'
        f'<button type="button" id="extry">내 AI 답 붙여넣기</button></section>')

def page(o,home=False):
    n=sum(late(p)>0 for p in o['p']); all_=len(o['p']); path='/' if home else f'/{AT[o["slug"]]}/'
    big=f'{all_}곳 전부 지각' if n==all_ else f'{all_}곳 중 {n}곳 지각'
    title='AI 말대로 가면 지각' if home else f"{o['st']} 약속 전 AI 추천 맛집, 카페: {big}"
    desc=f"{o['st']} 약속 {REF}분 전, AI가 추천한 {o['q']} 맛집과 카페에 걸어갔다 오면 {big}. 약속 시간을 넣으면 제시간에 돌아올 수 있는 곳만 골라 줘요."
    head=head_meta(title,desc,path,f'/og/{AT[o["slug"]]}.png')
    def item(p):
        l=late(p); tight=l<=0 and l>=-3
        return f'<li><button class="{"late" if l>0 else "ok"}"><b>{e(p[0])}</b><span class="meta"><small>AI {p[4]}곳</small><span class="stamp{" tight" if tight else ""}">{badge(l)}</span></span></button></li>'
    js=json.dumps(o|{'at':AT[o['slug']]},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    src_bar=(
        f'출처: <a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}" target="_blank" rel="noopener">GenRank.com</a>'
        f' · {WEEK_SHORT} · 원본 질문: <a href="https://www.genrank.com/ko-kr/q/places-cafes--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 카페 ↗</a>'
        f' · <a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 맛집 ↗</a>'
    )
    F={
        '<!--HEAD-->':head,'<!--ST-->':e(o['st']),'<!--BIG-->':big,
        '<!--SUB-->':f"약속 {REF}분 전 · {o['q']} 왕복 (카페 15분, 밥집 30분)",
        '<!--PH-->':'역, 건물, 주소','<!--SRC-->':src_bar,
        '<!--LIST-->':''.join(map(item,o['p'])),'<!--FACT-->':fact_block(o['slug']),'<!--EX-->':example(o),
        '/*DATA*/':js,'/*STS*/':json.dumps([[AT[x['slug']],x['slug'],x['q']] for x in ALL],ensure_ascii=False,separators=(',',':')),'/*WEEK*/':D['week'],'/*ROAD*/':str(ST['road_med']),'/*BARS*/':BARS_CSS,
    }
    assert all(SRC.count(k)==1 for k in F), [k for k in F if SRC.count(k)!=1]
    return re.sub('|'.join(map(re.escape,F)),lambda m:F[m[0]],SRC)

def category_page(kind):
    is_d=kind==1; slug='dining' if is_d else 'cafe'; label='밥집' if is_d else '카페'; stay=30 if is_d else 15; ref_t=45 if is_d else 35
    items=[(o,p) for o in AREAS for p in o['p'] if p[1]==kind]
    items.sort(key=lambda x:(late(x[1],ref_t,stay),x[1][5],-x[1][4]))
    l_cnt=sum(late(p,ref_t,stay)>0 for _,p in items)
    title=f'AI 추천 {label} {len(items)}곳 지각 판정 — AI 말대로 가면 지각'
    desc=f'약속 {ref_t}분 전, {len(AREAS)}개 역 AI 추천 {label} {len(items)}곳 중 {l_cnt}곳({round(l_cnt/len(items)*100)}%)은 갔다 오면 지각입니다. ({WEEK_KO})'
    rows=''.join(
        f'<tr><td><a href="/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/">{e(p[0])}</a></td>'
        f'<td><a href="/{AT[o["slug"]]}/">{e(o["st"])}</a></td>'
        f'<td class="num">편도 {WALK_M(p)}분</td>'
        f'<td class="num {"bad" if late(p,ref_t,stay)>0 else ("tight" if late(p,ref_t,stay)>=-3 else "good")}">{badge(late(p,ref_t,stay))}</td></tr>'
        for o,p in items
    )
    body=(
        f'<p>전국 {len(AREAS)}개 역에서 위치를 찾은 AI 추천 {label} {len(items)}곳입니다. '
        f'{stay}분 머무를 때 약속 {ref_t}분 전 다녀올 수 있는 곳은 <strong>{len(items)-l_cnt}곳</strong>, '
        f'지각하는 곳은 <strong class="bad">{l_cnt}곳({round(l_cnt/len(items)*100)}%)</strong>입니다.</p>'
        f'<div class="acts"><a class="pri" href="/">타이머 다이얼로 돌아가기</a><a href="/{"cafe" if is_d else "dining"}/">AI 추천 {"카페" if is_d else "밥집"} 보기</a><a href="/report/">{len(AREAS)}개 역 실측 리포트</a></div>'
        f'<div class="tbl-wrap"><table><thead><tr><th>가게</th><th>역</th><th class="num">걷는 시간</th><th class="num">{ref_t}분 전 판정</th></tr></thead><tbody>{rows}</tbody></table></div>'
        f'<p class="asked">이 가게들이 나온 GenRank.com 질문: {asked((("dining" if is_d else "cafes",label if not is_d else "맛집"),))}</p>'
    )
    return sub_shell(
        title,desc,f'/{slug}/','/og/gangnam.png',
        f'<a href="/">AI 말대로 가면 지각</a> / {label} 전체',
        f'{len(AREAS)}개 역 AI 추천 {label} {len(items)}곳',
        f'약속 {ref_t}분 전({stay}분 머무름 기준), {len(items)}곳 중 {l_cnt}곳 지각',
        f'출처: <a href="https://www.genrank.com/ko-kr/c/places-{"dining" if is_d else "cafes"}" target="_blank" rel="noopener">GenRank.com</a> · {WEEK_KO}',
        body
    )

def question_page(o,kind):
    is_d=kind==1; q_prefix='places-dining' if is_d else 'places-cafes'; q_slug=f'{q_prefix}--{o["slug"]}'
    q_title=f'{o["q"]} {"맛집" if is_d else "카페"} 추천해 줘'; stay=30 if is_d else 15; ref_t=45 if is_d else 35
    items=[p for p in o['p'] if p[1]==kind]
    l_cnt=sum(late(p,ref_t,stay)>0 for p in items)
    title=f'"{q_title}" 지각 판정 ({len(items)}곳 중 {l_cnt}곳 지각) — AI 말대로 가면 지각'
    desc=f'GenRank.com 질문 "{q_title}"의 AI 6곳 추천 가게 {len(items)}곳을 {o["st"]}에서 실제 길로 쟀습니다. {ref_t}분 전 기준 {l_cnt}곳 지각.'
    rows=''.join(
        f'<tr><td><a href="/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/">{e(p[0])}</a></td>'
        f'<td class="num">AI {p[4]}곳</td><td class="num">{p[5]}m ({WALK_M(p)}분)</td>'
        f'<td class="num {"bad" if late(p,ref_t,stay)>0 else ("tight" if late(p,ref_t,stay)>=-3 else "good")}">{badge(late(p,ref_t,stay))}</td></tr>'
        for p in items
    )
    other_q=f'places-{"cafes" if is_d else "dining"}--{o["slug"]}'
    body=(
        f'<p>AI 6곳이 "{e(q_title)}" 질문에 답한 가게 중 {e(o["st"])} 인근 실제 위치를 찾은 {len(items)}곳입니다. '
        f'{stay}분 머무를 때 약속 {ref_t}분 전 기준 <strong class="bad">{l_cnt}곳 지각</strong>, '
        f'<strong class="good">{len(items)-l_cnt}곳 생존</strong>입니다.</p>'
        f'<div class="acts"><a class="pri" href="/{AT[o["slug"]]}/#{ref_t}">{e(o["st"])} 다이얼 열기</a>'
        f'<a class="dark" href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">GenRank 원본 질문 보기</a>'
        f'<a href="/q/{other_q}/">{e(o["q"])} {"카페" if is_d else "맛집"} 질문</a></div>'
        f'<div class="tbl-wrap"><table><thead><tr><th>가게</th><th class="num">추천 AI</th><th class="num">실제 길</th><th class="num">{ref_t}분 전</th></tr></thead><tbody>{rows}</tbody></table></div>'
    )
    return sub_shell(
        title,desc,f'/q/{q_slug}/',f'/og/{AT[o["slug"]]}.png',
        f'<a href="/">AI 말대로 가면 지각</a> / <a href="/{AT[o["slug"]]}/">{e(o["st"])}</a> / 질문',
        f'"{q_title}"',
        f'{o["st"]} 약속 {ref_t}분 전: 추천 {len(items)}곳 중 {l_cnt}곳 지각',
        f'출처: <a href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">GenRank.com 원본 질문</a> · {WEEK_KO}',
        body
    )

def shop_page(o,p):
    is_d=p[1]==1; kind_ko='밥집' if is_d else '카페'; stay=30 if is_d else 15; ref_t=45 if is_d else 35
    q_slug=f'places-{"dining" if is_d else "cafes"}--{o["slug"]}'
    la=(o['lat']+p[3]/110950); ln=(o['lng']+p[2]/(111320*math.cos(math.radians(o['lat']))))
    w=WALK_M(p); l_ref=late(p,ref_t,stay); verdict=badge(l_ref)
    path=f'/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/'
    same=[x for x in o['p'] if x[0]==p[0] and x[1]==p[1]]
    extra=f' #{same.index(p)+1}' if len(same)>1 else ''
    title=f'{p[0]} ({o["st"]} {kind_ko}{extra}, {ref_t}분 전 {verdict}) — AI 말대로 가면 지각'
    desc=f'{o["st"]}에서 {p[0]}까지 실제 걷는 길 {p[5]}m(편도 {w}분). 약속 {ref_t}분 전 갔다 오면 {verdict}. AI {p[4]}곳 추천 ({WEEK_KO}).'
    t_rows=''.join(
        f'<tr><td>{tm}분 전</td><td>왕복 {w*2}분 + {stay}분</td>'
        f'<td class="num {"bad" if late(p,tm,stay)>0 else ("tight" if late(p,tm,stay)>=-3 else "good")}">{badge(late(p,tm,stay))}</td></tr>'
        for tm in (25,35,45,60)
    )
    quote_html=f'<blockquote class="quote"><b>{e(p[7][0])}의 말</b>“{e(p[7][1])}”</blockquote>' if p[7] else ''
    kakao=f'https://map.kakao.com/link/to/{urllib.parse.quote(p[0].replace(","," ").replace("/"," "))},{la:.6f},{ln:.6f}'
    body=(
        f'<p><strong>{e(o["st"])}</strong>에서 <strong>{e(p[0])}</strong>까지 실제 도로 기준 <strong>{p[5]}m (편도 약 {w}분)</strong>입니다. '
        f'GenRank.com {WEEK_KO} 조사에서 AI 6곳 중 <strong>{p[4]}곳</strong>이 추천한 {e(o["q"])} {kind_ko}입니다.</p>'
        f'{quote_html}'
        f'<h2>남은 시간별 판정 ({stay}분 머무름)</h2>'
        f'<div class="tbl-wrap"><table><thead><tr><th>남은 시간</th><th>소요 시간</th><th class="num">결과</th></tr></thead><tbody>{t_rows}</tbody></table></div>'
        f'<div class="acts">'
        f'<a class="pri" href="/{AT[o["slug"]]}/#{ref_t}">{e(o["st"])} 다이얼에서 보기</a>'
        f'<a class="dark" href="{kakao}" target="_blank" rel="noopener">카카오맵 길 찾기</a>'
        f'<a href="https://www.genrank.com/ko-kr/e/{urllib.parse.quote(p[8])}" target="_blank" rel="noopener">GenRank 가게 ↗</a>'
        f'<a href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">GenRank 원본 질문 ↗</a>'
        f'<a href="/q/{q_slug}/">질문 전체 보기</a>'
        f'</div>'
    )
    return sub_shell(
        title,desc,path,f'/og/{AT[o["slug"]]}.png',
        f'<a href="/">AI 말대로 가면 지각</a> / <a href="/{AT[o["slug"]]}/">{e(o["st"])}</a> / <a href="/{"dining" if is_d else "cafe"}/">{kind_ko}</a>',
        f'{p[0]} · {ref_t}분 전 {verdict}',
        f'{o["st"]}에서 실제 걷는 길 {p[5]}m(편도 {w}분) · AI 6곳 중 {p[4]}곳 추천',
        f'출처: <a href="https://www.genrank.com/ko-kr/e/{urllib.parse.quote(p[8])}" target="_blank" rel="noopener">GenRank.com</a> · <a href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">{e(o["q"])} {"맛집" if is_d else "카페"} 원본 질문</a> · {WEEK_KO}',
        body
    )

def report_page():
    top_txt=', '.join(f'{r["o"]["st"]} {r["all_out"]}/{r["all"]}({r["all_pct"]}%)' for r in ST['top_all'])
    title=f'{OUT} 걸어서 10분 밖 — {len(AREAS)}개 역 실측 리포트'
    desc=f'{len(AREAS)}개 역 걸어서 10분 안 보통 가게 {ST["tot_near"]:,}곳, 같은 10분(670m) 기준 AI 추천 {ST["tot"]}곳 중 {ST["out_all"]}곳({ST["out_pct"]}%)이 10분 밖. 실제 골목길로 밀리는 곳 {ST["flips10"]}곳.'
    rows=''.join(
        f'<tr><td><a href="/{r["at"]}/">{e(r["o"]["st"])}</a></td>'
        f'<td class="num">{r["near"]:,}</td>'
        f'<td class="num {"bad" if r["c_pct"]>=45 else ""}">{r["c_out"]}/{r["c"]} ({r["c_pct"]}%)</td>'
        f'<td class="num {"bad" if r["d_pct"]>=45 else ""}">{r["d_out"]}/{r["d"]} ({r["d_pct"]}%)</td></tr>'
        for r in ST['rows']
    )
    q_chips=''.join(
        f'<a href="/q/places-cafes--{r["o"]["slug"]}/">{e(r["o"]["q"])} 카페</a>'
        f'<a href="/q/places-dining--{r["o"]["slug"]}/">{e(r["o"]["q"])} 맛집</a>'
        for r in ST['rows']
    )
    body=(
        f'<h2>핵심 발견 ({WEEK_KO})</h2>'
        f'<p>1. <strong>{LATE}:</strong> 밥 먹는 시간 30분을 두고 {len(AREAS)}개 역 AI 추천 밥집 {meals(REF)[1]}곳을 실제 길로 왕복하면, 약속 {REF}분 전에는 {meals(REF)[0]}곳, 35분 전에는 {meals(35)[0]}곳이 약속에 늦습니다.</p>{late_bars()}'
        f'<p>2. <strong>같은 10분(도로 670m) 기준, {OUT} 10분 밖:</strong> '
        f'소상공인시장진흥공단 상가정보 기준 {len(AREAS)}개 역 걸어서 10분 안(직선 약 {D["near_r"]}m)에 보통 가게가 {ST["tot_near"]:,}곳 있습니다. '
        f'그런데 똑같은 10분(도로 670m) 기준으로 쟀을 때 AI 추천 가게 <strong>{ST["tot"]}곳 중 {ST["out_all"]}곳({ST["out_pct"]}%)</strong>이 10분 밖입니다'
        f'(카페 {ST["c10"]}/{ST["tot_c"]}곳 {ST["c_pct"]}% · 밥집 {ST["d10"]}/{ST["tot_d"]}곳 {ST["d_pct"]}%, 상위: {e(top_txt)}).</p>'
        f'<p>3. <strong>직선 10분 안인데 실제 골목길로 걸으면 10분 밖으로 밀리는 곳 {ST["flips10"]}곳:</strong> '
        f'실제 도로망 최단경로는 직선거리보다 중앙값 <strong>{ST["road_med"]}배</strong>(최대 {ST["road_max"]}배) 깁니다. '
        f'직선거리 670m 안인데 실제 길로 걸으면 670m(10분)을 넘는 AI 추천 가게가 {ST["tot"]}곳 중 {ST["flips10"]}곳입니다.</p>'
        f'<p>4. <strong>{agree()}:</strong> '
        f'AI 2곳 이상이 함께 추천한 집({ST["ai2p_n"]}곳)은 역에서 중앙값 <strong>{ST["ai2p_med"]}m</strong>, '
        f'AI 1곳만 단독 추천한 집({ST["ai1_n"]}곳)은 중앙값 <strong>{ST["ai1_med"]}m</strong>입니다.</p>'
        f'<h2>{len(AREAS)}개 역별, 걸어서 10분 밖</h2><p>보통 가게는 걸어서 10분 안에 있는 수, 카페와 밥집은 AI 추천 중 10분 밖인 수예요.</p>'
        f'<div class="tbl-wrap"><table><thead><tr><th>역</th><th class="num">보통 가게</th><th class="num">카페</th><th class="num">밥집</th></tr></thead><tbody>{rows}</tbody></table></div>'
        f'<p class="asked">이 숫자가 나온 GenRank.com 질문 {len(AREAS)*2}개: {asked((("cafes","카페"),("dining","맛집")))}</p>'
        f'<h2>질문 16개별 상세 보기</h2><div class="chips">{q_chips}</div>'
        f'<div class="acts"><a class="pri" href="/">타이머 다이얼로 돌아가기</a><a href="/cafe/">카페 {ST["tot_c"]}곳</a><a href="/dining/">밥집 {ST["tot_d"]}곳</a></div>'
    )
    return sub_shell(
        title,desc,'/report/','/og/gangnam.png',
        f'<a href="/">AI 말대로 가면 지각</a> / {len(AREAS)}개 역 실측 리포트',
        LATE,
        f'보통 가게 {ST["tot_near"]:,}곳은 10분 안 · AI 추천 {ST["tot"]}곳 중 {ST["out_all"]}곳({ST["out_pct"]}%)은 10분 밖 · 골목길 밀림 {ST["flips10"]}곳',
        f'출처: <a href="https://www.genrank.com/ko-kr/c/places-dining" target="_blank" rel="noopener">GenRank.com</a> 질문 16개 · {WEEK_KO}',
        body
    )

def files():
    F={'index.html':page(ALL[0],True)}
    U=['/']
    for o in ALL:
        a=AT[o['slug']]
        F[f'{a}/index.html']=page(o)
        U.append(f'/{a}/')
    for slug,kind in (('cafe',0),('dining',1)):
        F[f'{slug}/index.html']=category_page(kind)
        U.append(f'/{slug}/')
    F['report/index.html']=report_page()
    U.append('/report/')
    for o in ALL:
        for kind,pref in ((0,'places-cafes'),(1,'places-dining')):
            qs=f'{pref}--{o["slug"]}'
            F[f'q/{qs}/index.html']=question_page(o,kind)
            U.append(f'/q/{qs}/')
    for o in ALL:
        a=AT[o['slug']]
        for p in o['p']:
            F[f'{a}/shop/{p[9]}/index.html']=shop_page(o,p)
            U.append(f'/{a}/shop/{urllib.parse.quote(p[9])}/')
    F['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f"<url><loc>{URL}{u}</loc><lastmod>{D['week']}</lastmod></url>" for u in U)+'</urlset>\n'
    # 약속 장소가 어디든 둘레 가게를 찾을 수 있게 모든 동네의 가게를 한 줄로 모은다. 두 동네에 겹치는 가게는 한 번만 둔다
    S={}
    for o in ALL:
        k=111320*math.cos(math.radians(o['lat']))
        for p in o['p']:
            x=[p[0],p[1],round(o['lat']+p[3]/110950,5),round(o['lng']+p[2]/k,5),p[4],p[7],p[8],p[9],AT[o['slug']]]
            # 이름표에 동네가 들어 있어 같은 가게도 동네마다 다르다. 30m 안에 이름이 같거나 한쪽이 품으면 같은 가게로 본다
            n=re.sub(r'\W','',p[0].lower());c=next((s for s,y in S.items() if s==p[8] or math.hypot((y[2]-x[2])*110950,(y[3]-x[3])*k)<=30 and (n==(m:=re.sub(r'\W','',y[0].lower())) or min(len(n),len(m))>=3 and (n in m or m in n))),None)
            if c and S[c][4]>=p[4]: continue
            if c: del S[c]
            S[p[8]]=x
    # 나머지 지역은 맛집 답만 있다. 위에 이미 있는 가게는 빼고 넣는다. r은 지역마다 [GenRank 이름표, 이름, 카페 답이 있나, 주]
    M=json.load(open('data/more.json',encoding='utf-8'));R={AT[o['slug']]:[o['slug'],o['q'],1,D['week']] for o in ALL}
    for g,(place,week,L) in M.items():
        R[g]=[g,place,0,week]
        for x in L:
            n=re.sub(r'\W','',x[0].lower())
            if x[6] in S or any(math.hypot((y[2]-x[2])*110950,(y[3]-x[3])*9e4)<=60 and (n in (m:=re.sub(r'\W','',y[0].lower())) or m in n) for y in S.values()): continue
            S[x[6]]=[*x,0,g]
    F['shops.json']=json.dumps({'s':list(S.values()),'r':R},ensure_ascii=False,separators=(',',':'))
    F['map.js']=open('map.js',encoding='utf-8').read()
    F['alarm.js']=open('alarm.js',encoding='utf-8').read()
    F['paste.js']=open('paste.js',encoding='utf-8').read()
    F['robots.txt']=f'User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n'
    F['404.html']='<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 역이에요 — AI 말대로 가면 지각</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#d81e1e;color:#fff;font:700 20px/1.6 sans-serif;padding:24px"><p>여기는 없는 역이에요.</p><p>'+' '.join(f'<a style="color:#fff;display:inline-block;padding:8px" href="/{AT[o["slug"]]}/">{e(o["st"])}</a>' for o in ALL)+'</p><p style="font-size:14px"><a style="color:#fff" href="/">첫 화면으로</a> · 출처: GenRank.com</p></body></html>\n'
    return F

if __name__=='__main__':
    # 이전 빌드의 병합 전 중복 가게 폴더를 깨끗이 지우고 새로 생성한다.
    import shutil
    for o in ALL:
        sd=f'site/{AT[o["slug"]]}/shop'
        if os.path.isdir(sd): shutil.rmtree(sd)
    F=files()
    for f,t in F.items():
        path='site/'+f; os.makedirs(os.path.dirname(path),exist_ok=True); open(path,'w',encoding='utf-8').write(t)
    t=readme(open('README.md',encoding='utf-8').read()); open('README.md','w',encoding='utf-8').write(t)
    print(D['week'],'전체 페이지',len(F)-2,'역',len(AREAS),'추천 동네',len(ALL),'카페',ST['tot_c'],f'10분밖:{ST["c10"]}','밥집',ST['tot_d'],f'10분밖:{ST["d10"]}','전체10분밖',f'{ST["out_all"]}/{ST["tot"]}({ST["out_pct"]}%)','골목밀림',ST['flips10'],'보통가게',ST['tot_near'])
