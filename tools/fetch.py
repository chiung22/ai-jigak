"""GenRank.com에서 역마다 카페, 맛집 질문의 이번 주 AI 답을 받아 data/names.json에 둔다.
자동 갱신: .github/workflows/weekly.yml (on: schedule: [{ cron: '41 19 * * 0,2' }], 매주 월·수 새벽 04:41 KST)이
이 스크립트를 실행해 새 주 AI 답을 받고 locate.py → walk.py → build.py → python -m unittest 통과 시 자동 커밋·푸시한다.
GENRANK_API_KEY가 있어야 한다. 지역 하나에 조회 한 번. 하나라도 못 받거나 검증에 실패하면 지난주 데이터를 그대로 유지한다.
--new를 붙이면 새로 넣어 아직 가게가 없는 역만 받는다."""
import json,os,re,sys,time,urllib.error,urllib.request
API='https://www.genrank.com/api/v2/questions/results?language=ko'
KEY=os.environ.get('GENRANK_API_KEY') or sys.exit('GENRANK_API_KEY가 없습니다.')
def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'Authorization':'Bearer '+KEY}),timeout=60) as r:
                b=r.read()
                if 'json' not in r.headers.get('content-type',''): raise ValueError('JSON이 아닌 답')
                return json.loads(b),r.headers.get('x-quota-remaining')
        except urllib.error.HTTPError as e:
            if e.code!=429 and e.code<500: raise
            wait=int(e.headers.get('retry-after') or 5*2**i)
            if wait>120: sys.exit('오늘 조회 한도를 다 썼습니다.')
        except (urllib.error.URLError,TimeoutError): wait=5*2**i
        time.sleep(wait)
    sys.exit('다시 시도해도 받지 못했습니다.')
def said(text,name):
    """AI 답에서 그 가게를 말한 줄을 그대로 찾는다."""
    k=lambda s:re.sub(r'[^0-9a-z가-힣]','',s.lower()); n=[k(x) for x in {re.sub(r'\([^)]*\)','',name),*re.findall(r'\(([^)]*)\)',name)}]
    for line in (text or '').split('\n'):
        t=re.sub(r'\[([^\]]*)\]\([^)]*\)|[*#`|]+',lambda m:m[1] or '',line).strip(' -•·0123456789.')
        if any(len(x)>1 and x in k(t) for x in n) and len(t)>len(name)+8: return t
    return ''
if __name__=='__main__':
    P='data/names.json'; old=json.load(open(P)); new={'week':None,'areas':{}}
    if '--new' in sys.argv: new={'week':old['week'],'areas':{k:v for k,v in old['areas'].items() if v['names']}}
    for k,v in old['areas'].items():
        if k in new['areas']: continue
        d,rest=get(f'{API}&region_id={k}&slugs=places-cafes--{k},places-dining--{k}'); N={}; M={m['model_id']:m['name'] for r in d['results'] for m in r['models']}
        for r in d['results']:
            kind={'places-cafes--'+k:0,'places-dining--'+k:1}[r['question']['slug']]; new['week']=new['week'] or r['week_start']
            if r['week_start']!=new['week']: sys.exit(f"{v['st']} 답의 주가 다릅니다: {r['week_start']}, {new['week']}")
            if len({a['model_id'] for a in r['responses'] if a['response_text']})!=6: sys.exit(f"{v['st']} 답한 AI가 6곳이 아닙니다.")
            for a in r['responses']:
                for e in {e['id']:e for e in a['entities'] if e.get('role','answer')=='answer'}.values():
                    N.setdefault((kind,e['slug']),[e['name'],kind,{},e['slug']])[2][M.get(a['model_id'],a['model_id'])]=said(a['response_text'],e['name'])
        c=[sum(1 for x in N if x[0]==i) for i in(0,1)]
        if min(c)<10: sys.exit(f"{v['st']} 답이 모자랍니다: 카페 {c[0]}, 밥집 {c[1]}")
        new['areas'][k]={**{x:v[x] for x in('st','q','lat','lng')},'names':list(N.values())}; print(v['st'],'카페',c[0],'밥집',c[1],'남은 조회',rest)
    if old['week'] and new['week']!=old['week']: json.dump({'week':old['week'],'areas':{k:sorted({n[0] for n in v['names']}) for k,v in old['areas'].items() if v['names']}},open('data/last.json','w'),ensure_ascii=False,separators=(',',':')) # 새로 뜬 곳을 가리려고 지난주 목록을 남긴다
    json.dump(new,open(P,'w'),ensure_ascii=False,indent=0); print('이번 주',new['week'])
