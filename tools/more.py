"""전국 75개 지역의 GenRank 맛집 답(같은 사람이 만든 공개 저장소 chiung22/genrank_chiki가 매주 받아 둔 것)에 위치를 붙여 data/more.json에 둔다.
위치는 정부 상가정보와 Overture에서 그 지역 안에 이름이 같은 자리가 딱 하나일 때만 쓴다.
사용: python tools/more.py <genrank_chiki 폴더>. 석 달에 한 번 cache를 새로 받았으면 먼저 python tools/more.py --index로 data/find.parquet을 만든다."""
import collections,glob,json,os,re,sys
import pyarrow as pa,pyarrow.parquet as pq
sys.path.insert(0,'tools')
from locate import key,km,GENERIC
def index():
    S=set();t=pq.read_table('cache/food.parquet').to_pydict()
    for n,b,y,x in zip(t['name'],t['branch'],t['lat'],t['lng']): S|={(q,y,x) for q in {key(n),key(n+b)}}
    for r in pq.read_table('cache/places.parquet').to_pylist():
        n=(r['names'] or {}).get('primary')
        if n and r['operating_status']!='permanently_closed' and re.search('restaurant|food|eat|cafe|bar|bbq|noodle|coffee|dining|bak',r['basic_category'] or ''): S.add((key(n),round(r['bbox']['ymin'],5),round(r['bbox']['xmin'],5)))
    S=sorted(x for x in S if len(x[0])>2);pq.write_table(pa.table({n:pa.array(v) for n,v in zip(('name','lat','lng'),zip(*S))}),'data/find.parquet',compression='zstd',compression_level=15);print('찾기 목록',len(S))
if __name__=='__main__':
    if sys.argv[1]=='--index': index();sys.exit()
    D=sys.argv[1];C=json.load(open(D+'/pins.json'));mine=json.load(open('data/names.json'))['areas'];I=collections.defaultdict(list);N=collections.defaultdict(dict)
    for f in sorted(glob.glob(D+'/data/*-20*.json')):
        d=json.load(open(f))
        if d['slug'] in mine or d['slug'] not in C: continue
        for x in d['items']: N[d['slug']][x['slug']]=(x,d['place'],d['week'])
    t=pq.read_table('data/find.parquet').to_pydict()
    for q,y,x in zip(t['name'],t['lat'],t['lng']): I[q].append((y,x))
    out={};n=m=0
    for k,L in sorted(N.items()):
        a,b=C[k];r=16 if k in('busan','daegu','daejeon','gwangju','incheon','jeju','sejong','ulsan') else 9 if '-' in k else 14;S=[]
        for s,(x,place,week) in L.items():
            n+=1;P=[]
            for q in dict.fromkeys((key(x['full']),key(x['shop']))):
                if len(q)<3 or q in GENERIC: continue
                P=[p for p in I.get(q,[]) if km(*p,a,b)<r]
                if P: break
            if not P or any(km(*P[0],*p)>.15 for p in P): continue
            w=x.get('say') or {};S.append([x['full'],1,round(P[0][0],5),round(P[0][1],5),x['ai'],[w['ai'],w['text']] if w.get('text') else 0,s]);m+=1
        if S: out[k]=[place,week,S]
    json.dump(out,open('data/more.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));print(len(N),'지역',n,'곳 가운데 위치 찾음',m);print({k:len(v[2]) for k,v in out.items()})
