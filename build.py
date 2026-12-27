"""src.html과 data/late.json으로 site/에 정적 페이지를 만든다.
홈(/), 역 8곳, 카테고리 2곳(/cafe/, /dining/), 전국 리포트(/report/), 질문 16곳(/q/.../), 가게 417곳(/<역>/shop/.../)."""
import html,json,math,os,re,urllib.parse
URL='https://ai-jigak.vercel.app'
AT={'seoul-gangnam':'gangnam','seoul-seongdong':'seongsu','seoul-jongno':'jongno3ga','seoul-jung':'euljiro3ga','seoul-seodaemun':'sinchon','seoul-gwangjin':'konkuk','busan-seomyeon':'seomyeon','busan-haeundae':'haeundae'}
D=json.load(open('data/late.json',encoding='utf-8')); SRC=open('src.html',encoding='utf-8').read()
AREAS=sorted(D['areas'],key=lambda o:list(AT).index(o['slug']))
late=lambda p,T=35,meal=30:math.ceil(2*p[5]/67+(meal if p[1] else 15)+3-T)
WALK_M=lambda p:math.ceil(p[5]/67)
e=html.escape
WEEK_KO=f"{int(D['week'][:4])}년 {int(D['week'][5:7])}월 {int(D['week'][8:])}일 주"
WEEK_SHORT=f"{int(D['week'][5:7])}월 {int(D['week'][8:])}일 주"

# 각 역 내부에서 유일한 가게 URL 슬러그(p[9])를 결정한다.
def assign_shop_slugs():
    for o in AREAS:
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
    tot_c=tot_d=lc35=ld35=ld15=0
    for o in AREAS:
        cs=[p for p in o['p'] if p[1]==0]; ds=[p for p in o['p'] if p[1]==1]
        c_late=sum(late(p,35,30)>0 for p in cs); d_late=sum(late(p,35,30)>0 for p in ds); d_late15=sum(late(p,35,15)>0 for p in ds)
        tot_c+=len(cs); tot_d+=len(ds); lc35+=c_late; ld35+=d_late; ld15+=d_late15
        rows.append({'o':o,'at':AT[o['slug']],'c':len(cs),'c_late':c_late,'c_ok':len(cs)-c_late,'d':len(ds),'d_late':d_late,'d_late15':d_late15})
    return {'rows':rows,'tot_c':tot_c,'tot_d':tot_d,'tot':tot_c+tot_d,'lc35':lc35,'ld35':ld35,'ld15':ld15}

ST=stats()

def head_meta(title,desc,path,og_img):
    return f'''<title>{e(title)}</title>
<meta name="description" content="{e(desc)}"><link rel="canonical" href="{URL}{path}"><link rel="icon" href="/icon.svg" type="image/svg+xml"><meta name="theme-color" content="#d81e1e">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="{URL}{path}"><meta property="og:image" content="{URL}{og_img}"><meta name="twitter:card" content="summary_large_image">'''

def fact_block(cur_slug=None):
    rows_html=''.join(
        f'<tr><td><a href="/{r["at"]}/"{(" aria-current=\"page\"" if r["o"]["slug"]==cur_slug else "")}>{e(r["o"]["st"])}</a></td>'
        f'<td class="bad">{r["d_late"]}/{r["d"]}</td>'
        f'<td>{r["c_late"]}/{r["c"]} ({round(r["c_late"]/r["c"]*100)}%)</td>'
        f'<td><a href="/q/places-cafes--{r["o"]["slug"]}/">카페</a> · <a href="/q/places-dining--{r["o"]["slug"]}/">맛집</a></td></tr>'
        for r in ST['rows']
    )
    pct_c=round(ST['lc35']/ST['tot_c']*100)
    return (
        f'<section class="fact" id="fact" aria-labelledby="fact-h">'
        f'<h2 id="fact-h">약속 35분 전, 8개 역 AI 추천 밥집 {ST["tot_d"]}곳 중 {ST["ld35"]}곳 지각</h2>'
        f'<p>전국 8개 역에서 위치를 찾은 AI 추천 가게 {ST["tot"]}곳({WEEK_KO})을 실제 걷는 길로 쟀습니다. '
        f'밥집은 30분 먹고 3분 여유를 두면 <strong>{ST["tot_d"]}곳 전부 지각</strong>(15분 만에 마시듯 먹어도 {ST["ld15"]}곳 지각), '
        f'카페는 {ST["tot_c"]}곳 중 <strong>{ST["lc35"]}곳({pct_c}%)이 지각</strong>입니다.</p>'
        f'<div class="tbl-wrap"><table><thead><tr><th>역</th><th>밥집 지각</th><th>카페 지각</th><th>질문별</th></tr></thead><tbody>{rows_html}</tbody></table></div>'
        f'<nav class="links" aria-label="모아보기">'
        f'<a href="/report/">8개 역 전체 실측 리포트</a>'
        f'<a href="/cafe/">AI 추천 카페 {ST["tot_c"]}곳</a>'
        f'<a href="/dining/">AI 추천 밥집 {ST["tot_d"]}곳</a>'
        f'</nav></section>'
    )

SUB_CSS='''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;700&display=swap">
<style>
:root{color-scheme:light;--red:#d81e1e;--ink:#1b1413;--ok:#0b5bd3}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.55 "Noto Sans KR","Apple SD Gothic Neo",sans-serif;overflow-x:clip}
h1,h2,.stamp,.big{font-family:"Black Han Sans","Apple SD Gothic Neo",sans-serif;font-weight:400}
.top{background:var(--red);color:#fff;padding:16px 16px 20px}.in{max-width:640px;margin:auto}
.crumb{margin:0 0 8px;font-size:13.5px}.crumb a{color:#fff;text-underline-offset:2px}
h1{font-size:clamp(26px,7.6vw,40px);line-height:1.1;margin:0 0 8px;word-break:keep-all}
.lead{margin:0 0 8px;font-size:15px;color:#fff4f2;word-break:keep-all}
.src{margin:0;font-size:13px;color:#ffecea}.src a{color:#fff;text-underline-offset:2px}
main{padding:18px 16px 48px}
h2{font-size:23px;line-height:1.2;margin:24px 0 10px;word-break:keep-all}
.tbl-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px}
th,td{padding:9px 5px;border-bottom:1px solid #dfd8d6;text-align:left}
th{font-size:12.5px;color:#5b504e;border-bottom:2px solid var(--ink);white-space:nowrap}
td:first-child{white-space:nowrap}
td a{color:var(--ink);font-weight:700;text-underline-offset:2px}
.num{text-align:right;white-space:nowrap}.bad{color:var(--red);font-weight:700}.good{color:var(--ok);font-weight:700}
.quote{margin:14px 0;padding:12px 14px;border-left:4px solid var(--red);background:#f7f3f2;font-size:15px;word-break:keep-all}
.quote b{display:block;font-size:13px;color:#5b504e;margin-bottom:4px}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.acts a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:4px;font-weight:700;font-size:14.5px;text-decoration:none;border:2px solid var(--ink);color:var(--ink);background:#fff}
.acts a.pri{background:var(--red);border-color:var(--red);color:#fff}
.acts a.dark{background:var(--ink);color:#fff}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}
.chips a{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:2px solid var(--ink);border-radius:4px;color:var(--ink);font-weight:700;font-size:14px;text-decoration:none}
.note{font-size:13px;color:#5b504e;margin:24px 0 0;padding-top:14px;border-top:1px solid #dfd8d6;word-break:keep-all}.note a{color:inherit}
a:focus-visible{outline:3px solid var(--ok);outline-offset:2px}.top a:focus-visible{outline-color:#fff}
</style>'''

def sub_shell(title,desc,path,og_img,crumb_html,h1,lead,src_html,body_html):
    return f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{head_meta(title,desc,path,og_img)}
{SUB_CSS}</head><body>
<header class="top"><div class="in"><p class="crumb">{crumb_html}</p><h1>{e(h1)}</h1><p class="lead">{e(lead)}</p><p class="src">{src_html}</p></div></header>
<main><div class="in">{body_html}<p class="note">출처: <a href="https://www.genrank.com">GenRank.com</a> · {WEEK_KO} 측정. 실제 걷는 길은 OpenStreetMap·Overture Maps 기준 1분당 67m로 계산했습니다. <a href="/">AI 말대로 가면 지각 첫 화면</a></p></div></main>
</body></html>'''

def page(o,home=False):
    n=sum(late(p)>0 for p in o['p']); all_=len(o['p']); path='/' if home else f'/{AT[o["slug"]]}/'
    big=f'{all_}곳 전부 지각' if n==all_ else f'{all_}곳 중 {n}곳 지각'
    title='AI 말대로 가면 지각' if home else f"{o['st']} 약속 전 AI 추천 맛집, 카페: {big}"
    desc=f"{o['st']} 약속 35분 전, AI가 추천한 {o['q']} 맛집과 카페에 걸어갔다 오면 {big}. 남은 시간을 돌리면 제시간에 돌아올 수 있는 곳만 남아요."
    head=head_meta(title,desc,path,f'/og/{AT[o["slug"]]}.png')
    st=''.join(f'<a href="/{AT[x["slug"]]}/"{(" aria-current=\"page\"" if x is o else "")}>{e(x["st"])}</a>' for x in AREAS)
    item=lambda p:f'<li><button class="{"late" if late(p)>0 else "ok"}"><b>{e(p[0])}</b><span class="meta"><small>AI {p[4]}곳</small><span class="stamp">{f"{late(p)}분 지각" if late(p)>0 else f"{-late(p)}분 여유" if late(p) else "딱 맞음"}</span></span></button></li>'
    js=json.dumps(o|{'at':AT[o['slug']]},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    src_bar=(
        f'출처: <a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}" target="_blank" rel="noopener">GenRank.com</a>'
        f' · {WEEK_SHORT} (<a href="https://www.genrank.com/ko-kr/q/places-cafes--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 카페</a>'
        f' · <a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}" target="_blank" rel="noopener">{e(o["q"])} 맛집</a>)'
    )
    F={
        '<!--HEAD-->':head,
        '<!--ST-->':st,
        '<!--BIG-->':big,
        '<!--SUB-->':f"약속 35분 전, AI 추천 {o['q']} 가게에 갔다 오면",
        '<!--PH-->':f"{o['st']}에 있어요",
        '<!--SRC-->':src_bar,
        '<!--LIST-->':''.join(map(item,o['p'])),
        '<!--FACT-->':fact_block(o['slug']),
        '/*DATA*/':js,
        '/*WEEK*/':D['week'],
    }
    assert all(SRC.count(k)==1 for k in F), [k for k in F if SRC.count(k)!=1]
    return re.sub('|'.join(map(re.escape,F)),lambda m:F[m[0]],SRC)

def category_page(kind):
    is_d=kind==1; slug='dining' if is_d else 'cafe'; label='밥집' if is_d else '카페'; stay=30 if is_d else 15
    items=[(o,p) for o in AREAS for p in o['p'] if p[1]==kind]
    items.sort(key=lambda x:(late(x[1],35,stay),x[1][5],-x[1][4]))
    l_cnt=sum(late(p,35,stay)>0 for _,p in items)
    title=f'AI 추천 {label} {len(items)}곳 지각 판정 — AI 말대로 가면 지각'
    desc=f'약속 35분 전, 8개 역 AI 추천 {label} {len(items)}곳 중 {l_cnt}곳은 갔다 오면 지각입니다. ({WEEK_KO})'
    rows=''.join(
        f'<tr><td><a href="/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/">{e(p[0])}</a></td>'
        f'<td><a href="/{AT[o["slug"]]}/">{e(o["st"])}</a></td>'
        f'<td class="num">편도 {WALK_M(p)}분</td>'
        f'<td class="num {"bad" if late(p,35,stay)>0 else "good"}">{f"{late(p,35,stay)}분 지각" if late(p,35,stay)>0 else f"{-late(p,35,stay)}분 여유" if late(p,35,stay) else "딱 맞음"}</td></tr>'
        for o,p in items
    )
    body=(
        f'<p>전국 8개 역에서 위치를 찾은 AI 추천 {label} {len(items)}곳입니다. '
        f'{stay}분 머물고 여유 3분을 두었을 때 35분 안에 다녀올 수 있는 곳은 <strong>{len(items)-l_cnt}곳</strong>, '
        f'지각하는 곳은 <strong class="bad">{l_cnt}곳({round(l_cnt/len(items)*100)}%)</strong>입니다.</p>'
        f'<div class="acts"><a class="pri" href="/">타이머 다이얼로 돌아가기</a><a href="/{"cafe" if is_d else "dining"}/">AI 추천 {"카페" if is_d else "밥집"} 보기</a><a href="/report/">8개 역 실측 리포트</a></div>'
        f'<table><thead><tr><th>가게</th><th>역</th><th class="num">걷는 시간</th><th class="num">35분 전 판정</th></tr></thead><tbody>{rows}</tbody></table>'
    )
    return sub_shell(
        title,desc,f'/{slug}/','/og/gangnam.png',
        f'<a href="/">AI 말대로 가면 지각</a> / {label} 전체',
        f'8개 역 AI 추천 {label} {len(items)}곳',
        f'약속 35분 전({stay}분 머무름 기준), {len(items)}곳 중 {l_cnt}곳 지각',
        f'출처: <a href="https://www.genrank.com/ko-kr/c/places-{"dining" if is_d else "cafes"}" target="_blank" rel="noopener">GenRank.com</a> · {WEEK_KO}',
        body
    )

def question_page(o,kind):
    is_d=kind==1; q_prefix='places-dining' if is_d else 'places-cafes'; q_slug=f'{q_prefix}--{o["slug"]}'
    q_title=f'{o["q"]} {"맛집" if is_d else "카페"} 추천해 줘'; stay=30 if is_d else 15
    items=[p for p in o['p'] if p[1]==kind]
    l_cnt=sum(late(p,35,stay)>0 for p in items)
    title=f'"{q_title}" 지각 판정 ({len(items)}곳 중 {l_cnt}곳 지각) — AI 말대로 가면 지각'
    desc=f'GenRank.com 질문 "{q_title}"의 AI 6곳 추천 가게 {len(items)}곳을 {o["st"]}에서 실제 길로 쟀습니다. 35분 전 기준 {l_cnt}곳 지각.'
    rows=''.join(
        f'<tr><td><a href="/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/">{e(p[0])}</a></td>'
        f'<td class="num">AI {p[4]}곳</td><td class="num">{p[5]}m ({WALK_M(p)}분)</td>'
        f'<td class="num {"bad" if late(p,35,stay)>0 else "good"}">{f"{late(p,35,stay)}분 지각" if late(p,35,stay)>0 else f"{-late(p,35,stay)}분 여유" if late(p,35,stay) else "딱 맞음"}</td></tr>'
        for p in items
    )
    other_q=f'places-{"cafes" if is_d else "dining"}--{o["slug"]}'
    body=(
        f'<p>AI 6곳이 "{e(q_title)}" 질문에 답한 가게 중 {e(o["st"])} 인근 실제 위치를 찾은 {len(items)}곳입니다. '
        f'{stay}분 머물고 3분 여유를 두면 35분 전 기준 <strong class="bad">{l_cnt}곳 지각</strong>, '
        f'<strong class="good">{len(items)-l_cnt}곳 생존</strong>입니다.</p>'
        f'<div class="acts"><a class="pri" href="/{AT[o["slug"]]}/">{e(o["st"])} 다이얼 열기</a>'
        f'<a class="dark" href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">GenRank 원본 질문 보기</a>'
        f'<a href="/q/{other_q}/">{e(o["q"])} {"카페" if is_d else "맛집"} 질문</a></div>'
        f'<table><thead><tr><th>가게</th><th class="num">추천 AI</th><th class="num">실제 길(편도)</th><th class="num">35분 전</th></tr></thead><tbody>{rows}</tbody></table>'
    )
    return sub_shell(
        title,desc,f'/q/{q_slug}/',f'/og/{AT[o["slug"]]}.png',
        f'<a href="/">AI 말대로 가면 지각</a> / <a href="/{AT[o["slug"]]}/">{e(o["st"])}</a> / 질문',
        f'"{q_title}"',
        f'{o["st"]} 약속 35분 전: 추천 {len(items)}곳 중 {l_cnt}곳 지각',
        f'출처: <a href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">GenRank.com 원본 질문</a> · {WEEK_KO}',
        body
    )

def shop_page(o,p):
    is_d=p[1]==1; kind_ko='밥집' if is_d else '카페'; stay=30 if is_d else 15
    q_slug=f'places-{"dining" if is_d else "cafes"}--{o["slug"]}'
    la=(o['lat']+p[3]/110950); ln=(o['lng']+p[2]/(111320*math.cos(math.radians(o['lat']))))
    w=WALK_M(p); l35=late(p,35,stay)
    verdict=f'{l35}분 지각' if l35>0 else (f'{-l35}분 여유' if l35 else '딱 맞음')
    path=f'/{AT[o["slug"]]}/shop/{urllib.parse.quote(p[9])}/'
    same=[x for x in o['p'] if x[0]==p[0] and x[1]==p[1]]
    extra=f' #{same.index(p)+1}' if len(same)>1 else ''
    title=f'{p[0]} ({o["st"]} {kind_ko}{extra}, 35분 전 {verdict}) — AI 말대로 가면 지각'
    desc=f'{o["st"]}에서 {p[0]}까지 실제 걷는 길 {p[5]}m(편도 {w}분). 약속 35분 전 갔다 오면 {verdict}. AI {p[4]}곳 추천 ({WEEK_KO}).'
    t_rows=''.join(
        f'<tr><td>약속 {tm}분 전</td><td class="num">왕복 {w*2}분 + 머무름 {stay}분 + 여유 3분</td>'
        f'<td class="num {"bad" if late(p,tm,stay)>0 else "good"}">{f"{late(p,tm,stay)}분 지각" if late(p,tm,stay)>0 else f"{-late(p,tm,stay)}분 여유" if late(p,tm,stay) else "딱 맞음"}</td></tr>'
        for tm in (25,35,45,60)
    )
    quote_html=f'<blockquote class="quote"><b>{e(p[7][0])}의 말</b>{e(p[7][1])}</blockquote>' if p[7] else ''
    kakao=f'https://map.kakao.com/link/to/{urllib.parse.quote(p[0].replace(","," ").replace("/"," "))},{la:.6f},{ln:.6f}'
    body=(
        f'<p><strong>{e(o["st"])}</strong>에서 <strong>{e(p[0])}</strong>까지 실제 도로 기준 <strong>{p[5]}m (편도 약 {w}분)</strong>입니다. '
        f'GenRank.com {WEEK_KO} 조사에서 AI 6곳 중 <strong>{p[4]}곳</strong>이 추천한 {e(o["q"])} {kind_ko}입니다.</p>'
        f'{quote_html}'
        f'<h2>남은 시간별 지각 판정 ({stay}분 머무름)</h2>'
        f'<table><thead><tr><th>남은 시간</th><th class="num">필요 시간</th><th class="num">결과</th></tr></thead><tbody>{t_rows}</tbody></table>'
        f'<div class="acts">'
        f'<a class="pri" href="/{AT[o["slug"]]}/#35">{e(o["st"])} 다이얼에서 보기</a>'
        f'<a class="dark" href="{kakao}" target="_blank" rel="noopener">카카오맵 길 찾기</a>'
        f'<a href="https://www.genrank.com/ko-kr/e/{urllib.parse.quote(p[8])}" target="_blank" rel="noopener">GenRank 가게 페이지</a>'
        f'<a href="/q/{q_slug}/">질문 전체 보기</a>'
        f'</div>'
    )
    return sub_shell(
        title,desc,path,f'/og/{AT[o["slug"]]}.png',
        f'<a href="/">AI 말대로 가면 지각</a> / <a href="/{AT[o["slug"]]}/">{e(o["st"])}</a> / <a href="/{"dining" if is_d else "cafe"}/">{kind_ko}</a>',
        f'{p[0]} · 35분 전 {verdict}',
        f'{o["st"]}에서 실제 걷는 길 {p[5]}m(편도 {w}분) · AI 6곳 중 {p[4]}곳 추천',
        f'출처: <a href="https://www.genrank.com/ko-kr/e/{urllib.parse.quote(p[8])}" target="_blank" rel="noopener">GenRank.com</a> · <a href="https://www.genrank.com/ko-kr/q/{q_slug}" target="_blank" rel="noopener">{e(o["q"])} {"맛집" if is_d else "카페"} 원본 질문</a> · {WEEK_KO}',
        body
    )

def report_page():
    title=f'8개 역 AI 추천 가게 {ST["tot"]}곳 지각 실측 리포트 — AI 말대로 가면 지각'
    desc=f'약속 35분 전, 8개 역 AI 추천 밥집 {ST["tot_d"]}곳은 전부 지각(100%), 카페 {ST["tot_c"]}곳 중 {ST["lc35"]}곳 지각. 실제 도로망 계산 근거와 GenRank 원본 질문 16개.'
    rows=''.join(
        f'<tr><td><a href="/{r["at"]}/">{e(r["o"]["st"])}</a></td>'
        f'<td class="num bad">{r["d_late"]}/{r["d"]} ({r["d_late15"]})</td>'
        f'<td class="num {"bad" if r["c_late"]*2>=r["c"] else ""}">{r["c_late"]}/{r["c"]} ({round(r["c_late"]/r["c"]*100)}%)</td>'
        f'<td class="num"><a href="https://www.genrank.com/ko-kr/q/places-cafes--{r["o"]["slug"]}" target="_blank" rel="noopener">카페</a> · '
        f'<a href="https://www.genrank.com/ko-kr/q/places-dining--{r["o"]["slug"]}" target="_blank" rel="noopener">맛집</a></td></tr>'
        for r in ST['rows']
    )
    q_chips=''.join(
        f'<a href="/q/places-cafes--{r["o"]["slug"]}/">{e(r["o"]["q"])} 카페</a>'
        f'<a href="/q/places-dining--{r["o"]["slug"]}/">{e(r["o"]["q"])} 맛집</a>'
        for r in ST['rows']
    )
    body=(
        f'<h2>핵심 발견 ({WEEK_KO})</h2>'
        f'<p>1. <strong>밥집 {ST["tot_d"]}곳 중 {ST["ld35"]}곳(100%) 지각:</strong> 약속 35분 전, 30분 식사 + 여유 3분 기준으로는 8개 역 어디서든 AI 추천 밥집에 다녀오면 지각합니다. 15분 만에 마시듯 먹어도 {ST["ld15"]}곳({round(ST["ld15"]/ST["tot_d"]*100)}%)이 지각입니다.</p>'
        f'<p>2. <strong>카페 {ST["tot_c"]}곳 중 {ST["lc35"]}곳({round(ST["lc35"]/ST["tot_c"]*100)}%) 지각:</strong> 강남역은 AI 추천 카페 17곳 중 13곳(76%), 서면역은 23곳 중 16곳(70%), 성수역은 18곳 중 12곳(67%)이 35분 안에 못 돌아옵니다.</p>'
        f'<p>3. <strong>실제 길은 직선거리보다 평균 1.3배 깁니다:</strong> OpenStreetMap·Overture Maps 실제 도로망 최단경로(1분당 67m)로 계산했습니다.</p>'
        f'<h2>8개 역별 35분 전 지각 표</h2>'
        f'<p style="font-size:13px;color:#5b504e;margin:-4px 0 8px">밥집 괄호 안은 15분 만에 마시듯 먹을 때 지각 수입니다.</p>'
        f'<div class="tbl-wrap"><table><thead><tr><th>역</th><th class="num">밥집(15분)</th><th class="num">카페</th><th class="num">원본</th></tr></thead><tbody>{rows}</tbody></table></div>'
        f'<h2>질문 16개별 상세 보기</h2><div class="chips">{q_chips}</div>'
        f'<div class="acts"><a class="pri" href="/">타이머 다이얼로 돌아가기</a><a href="/cafe/">카페 {ST["tot_c"]}곳</a><a href="/dining/">밥집 {ST["tot_d"]}곳</a></div>'
    )
    return sub_shell(
        title,desc,'/report/','/og/gangnam.png',
        '<a href="/">AI 말대로 가면 지각</a> / 8개 역 실측 리포트',
        f'8개 역 AI 추천 {ST["tot"]}곳 지각 실측 리포트',
        f'약속 35분 전, 밥집 {ST["tot_d"]}곳 전부 지각 · 카페 {ST["tot_c"]}곳 중 {ST["lc35"]}곳 지각',
        f'출처: <a href="https://www.genrank.com" target="_blank" rel="noopener">GenRank.com</a> 질문 16개 · {WEEK_KO}',
        body
    )

def files():
    F={'index.html':page(AREAS[0],True)}
    U=['/']
    for o in AREAS:
        a=AT[o['slug']]
        F[f'{a}/index.html']=page(o)
        U.append(f'/{a}/')
    for slug,kind in (('cafe',0),('dining',1)):
        F[f'{slug}/index.html']=category_page(kind)
        U.append(f'/{slug}/')
    F['report/index.html']=report_page()
    U.append('/report/')
    for o in AREAS:
        for kind,pref in ((0,'places-cafes'),(1,'places-dining')):
            qs=f'{pref}--{o["slug"]}'
            F[f'q/{qs}/index.html']=question_page(o,kind)
            U.append(f'/q/{qs}/')
    for o in AREAS:
        a=AT[o['slug']]
        for p in o['p']:
            F[f'{a}/shop/{p[9]}/index.html']=shop_page(o,p)
            U.append(f'/{a}/shop/{urllib.parse.quote(p[9])}/')
    F['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f"<url><loc>{URL}{u}</loc><lastmod>{D['week']}</lastmod></url>" for u in U)+'</urlset>\n'
    F['robots.txt']=f'User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n'
    F['404.html']='<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 역이에요 — AI 말대로 가면 지각</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#d81e1e;color:#fff;font:700 20px/1.6 sans-serif;padding:24px"><p>여기는 없는 역이에요.</p><p>'+' '.join(f'<a style="color:#fff;display:inline-block;padding:8px" href="/{AT[o["slug"]]}/">{e(o["st"])}</a>' for o in AREAS)+'</p><p style="font-size:14px"><a style="color:#fff" href="/">첫 화면으로</a> · 출처: GenRank.com</p></body></html>\n'
    return F

if __name__=='__main__':
    F=files()
    for f,t in F.items():
        path='site/'+f; os.makedirs(os.path.dirname(path),exist_ok=True); open(path,'w',encoding='utf-8').write(t)
    print(D['week'],'전체 페이지',len(F)-2,'역',len(AREAS),'카페',ST['tot_c'],'밥집',ST['tot_d'],'35분 전 밥집 지각',ST['ld35'])
