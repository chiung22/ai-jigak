"""src.html에 역 하나씩 자료를 넣어 site/에 역마다 한 장씩 만든다. 첫 화면은 강남역이다."""
import html,json,math,os,re
URL='https://ai-jigak.vercel.app'
AT={'seoul-gangnam':'gangnam','seoul-seongdong':'seongsu','seoul-jongno':'jongno3ga','seoul-jung':'euljiro3ga','seoul-seodaemun':'sinchon','seoul-gwangjin':'konkuk','busan-seomyeon':'seomyeon','busan-haeundae':'haeundae'}
D=json.load(open('data/late.json',encoding='utf-8')); SRC=open('src.html',encoding='utf-8').read()
AREAS=sorted(D['areas'],key=lambda o:list(AT).index(o['slug']))
late=lambda p,T=35,meal=30:math.ceil(2*p[5]/67+(meal if p[1] else 15)+3-T)
def page(o,home=False):
    e=html.escape; n=sum(late(p)>0 for p in o['p']); all_=len(o['p']); path='/' if home else '/'+AT[o['slug']]
    big=f'{all_}곳 전부 지각' if n==all_ else f'{all_}곳 중 {n}곳 지각'
    title='AI 말대로 가면 지각' if home else f"{o['st']} 약속 전 AI 추천 맛집, 카페: {big}"
    desc=f"{o['st']} 약속 35분 전, AI가 추천한 {o['q']} 맛집과 카페에 걸어갔다 오면 {big}. 남은 시간을 돌리면 제시간에 돌아올 수 있는 곳만 남아요."
    head=f'''<title>{e(title)}</title>
<meta name="description" content="{e(desc)}"><link rel="canonical" href="{URL}{path}"><link rel="icon" href="/icon.svg" type="image/svg+xml"><meta name="theme-color" content="#d81e1e">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="{URL}{path}"><meta property="og:image" content="{URL}/og/{AT[o['slug']]}.png"><meta name="twitter:card" content="summary_large_image">'''
    st=''.join(f'<a href="/{AT[x["slug"]]}"{' aria-current="page"' if x is o else ""}>{x["st"]}</a>' for x in AREAS)
    item=lambda p:f'<li><button class="{"late" if late(p)>0 else "ok"}"><b>{e(p[0])}</b><small>걸어서 {math.ceil(p[5]/67)}분</small><span class="stamp">{f"{late(p)}분 지각" if late(p)>0 else f"{-late(p)}분 여유" if late(p) else "딱 맞음"}</span></button></li>'
    js=json.dumps(o|{'at':AT[o['slug']]},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    F={'<!--HEAD-->':head,'<!--ST-->':st,'<!--BIG-->':big,'<!--SUB-->':f"약속 35분 전, AI 추천 {o['q']} 가게에 갔다 오면",'<!--PH-->':f"{o['st']}에 있어요",'<!--SRC-->':f'<a href="https://www.genrank.com/ko-kr/q/places-dining--{o["slug"]}">GenRank.com</a> {int(D["week"][5:7])}월 {int(D["week"][8:])}일 주에 AI 6곳이 답한 가게','<!--LIST-->':''.join(map(item,o['p'])),'/*DATA*/':js,'/*WEEK*/':D['week']}
    assert all(SRC.count(k)==1 for k in F)
    return re.sub('|'.join(map(re.escape,F)),lambda m:F[m[0]],SRC)
def files():
    F={'index.html':page(AREAS[0],True)}|{AT[o['slug']]+'/index.html':page(o) for o in AREAS}
    U=['/']+['/'+AT[o['slug']] for o in AREAS]
    F['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f"<url><loc>{URL}{u}</loc><lastmod>{D['week']}</lastmod></url>" for u in U)+'</urlset>\n'
    F['robots.txt']=f'User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n'
    F['404.html']='<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 역이에요</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#d81e1e;color:#fff;font:700 20px/1.6 sans-serif"><p>여기는 없는 역이에요.<p>'+' '.join(f'<a style="color:#fff;display:inline-block;padding:8px" href="/{AT[o["slug"]]}">{o["st"]}</a>' for o in AREAS)+'</body></html>\n'
    return F
if __name__=='__main__':
    for f,t in files().items(): f='site/'+f; os.makedirs(os.path.dirname(f),exist_ok=True); open(f,'w',encoding='utf-8').write(t)
    M=[p for o in AREAS for p in o['p'] if p[1]]; print(D['week'],'역',len(AREAS),'밥집',len(M),'35분 전 지각',sum(late(p)>0 for p in M))
