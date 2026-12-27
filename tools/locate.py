"""AI가 부른 가게 이름에 위치를 붙인다 → data/places.json
정부 상가정보와 Overture에서 추린 data/shops.parquet을 겹쳐 본다.
둘이 150m 안에서 같으면 믿고, 하나에만 있으면 역에서 1.6km 안일 때만 쓴다. 가까이에 같은 이름이 둘이면 버린다."""
import json,math,re
import pyarrow.parquet as pq
AREAS='성수|강남|종로|을지로|신촌|건대|서면|해운대|부산|잠실|홍대|이태원|여의도|서울대입구|노원|고속터미널|고터|반포'
GENERIC={'카페','커피','식당','베이커리','국밥','갈비','스시','초밥',*AREAS.split('|')}
km=lambda a,b,c,d:math.hypot((b-d)*88.8,(a-c)*111)
key=lambda s:re.sub(r'[^0-9a-z가-힣]','',re.sub(r'\([^)]*\)','',(s or '').lower()))
def parts(name):
    b=re.sub(r'\([^)]*\)','',name).strip();w=b.split();branch=''
    if len(w)>1 and re.search('점$|본관$|별관$',w[-1]): branch=key(w[-1]);w=w[:-1]
    c=key(''.join(w));short=re.sub(f'^({AREAS})|({AREAS}|본점)$','',c)
    return key(b),c,short if len(short)>=3 else c,branch
def find(name,P,a,b):
    full,c,short,branch=parts(name);X=[]
    for q in(full,c,short):
        if q in GENERIC or len(q)<2: continue
        X=[p for p in P if q in p[2:]]
        if X: break
    if not X and len(short)>=4: X=[p for p in P if short in p[3] or (len(p[2])>=4 and p[2] in c)]
    if len(X)>1 and branch:
        t=re.sub('(본점|직영점|점)$','',branch);X=[p for p in X if t and t in p[3]] or X
    if not X: return None
    X.sort(key=lambda p:km(p[0],p[1],a,b));n=X[0]
    return None if any(km(p[0],p[1],n[0],n[1])>.12 and km(p[0],p[1],a,b)<1.6 for p in X) else n
if __name__=='__main__':
    N=json.load(open('data/names.json'));A=N['areas'];R=pq.read_table('data/shops.parquet').to_pylist();out={};n=0
    for k,v in A.items():
        a,b=v['lat'],v['lng'];G,P=([(r['lat'],r['lng'],r['name'],r['full']) for r in R if r['area']==k and r['src']==s] for s in(0,1));got=[]
        for g in v['names']:
            x,y=find(g[0],G,a,b),find(g[0],P,a,b);p=None
            if x and y and km(*x[:2],*y[:2])<.15: p=x
            else:
                near=[q for q in(x,y) if q and km(*q[:2],a,b)<1.6]
                if len(near)==1: p=near[0]
            if p: got.append([*g,p[0],p[1]])
        out[k]=got;n+=len(got);print(v['st'],f"{len(got)}/{len(v['names'])}")
    print('찾음',n);json.dump({'week':N['week'],'areas':out},open('data/places.json','w'),ensure_ascii=False,indent=0)
