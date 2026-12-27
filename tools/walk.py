"""역에서 가게까지 실제 길로 걷는 거리를 재고 화면에 쓸 data/late.json을 만든다.
같은 좌표의 중복 엔티티(예: 농민백암순대 / 농민백암순대 강남직영점)를 하나로 병합하고,
정부 상가정보(shops.parquet)의 역 주변 보통 가게 수와 비교 통계도 함께 계산한다."""
import html,json,math,re,numpy as np
import pyarrow.parquet as pq, shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra,connected_components
from scipy.spatial import cKDTree

AREAS_RE=re.compile(r'성수|강남|종로|을지로|신촌|건대|서면|해운대|부산|본점|직영점|역점|\d+호점|점$')
T=pq.read_table('data/roads.parquet').to_pylist()
G=[(r['class'],shapely.from_wkb(r['geometry'])) for r in T if r['subtype']=='road' and r['class'] not in('motorway','trunk_link','motorway_link')]
box=np.array([g.bounds for _,g in G])
SHOPS=pq.read_table('data/shops.parquet').to_pylist()
A=json.load(open('data/names.json',encoding='utf-8'))['areas']
W=json.load(open('data/places.json',encoding='utf-8'))
rat=[];out=[]

def base_key(name):
    s=re.split(r'\s*\(',name)[0]
    s=re.sub(r'[^0-9a-z가-힣]','',s.lower())
    s=AREAS_RE.sub('',s)
    return s or re.sub(r'[^0-9a-z가-힣]','',name.lower())

def quote(said,name,others):
    """AI가 그 가게를 두고 한 말 가운데 읽기 좋은 길이 하나. 문장은 고치지 않고 뒤만 자른다."""
    k=lambda s:re.sub(r'[^0-9a-z가-힣]','',re.sub(r'\([^)]*\)','',s.lower())); L=[]
    for m,t in said.items():
        t=re.sub(r'\s+',' ',re.sub(r'\[\d+\]','',html.unescape(t))).strip(); u=k(t).replace(k(name),'')
        if t and not any(len(o)>2 and o in u for o in others): L.append((abs(len(t)-60),m,t))
    L.sort()
    if not L: return 0
    _,m,t=L[0]; return [m,t if len(t)<=110 else t[:108].rstrip()+'…']

for k,v in A.items():
    a,b=v['lat'],v['lng'];mx=111320*math.cos(math.radians(a));my=110950;D=.034
    I=np.where((box[:,0]<b+D)&(box[:,2]>b-D)&(box[:,1]<a+D*.85)&(box[:,3]>a-D*.85))[0]
    ID={};XY=[];E=[];lines=[]
    for i in I:
        cl,g=G[i];c=[(round((x-b)*mx,1),round((y-a)*my,1)) for x,y in g.coords];p=None
        for q in c:
            n=ID.setdefault(q,len(ID))
            if n==len(XY): XY.append(q)
            if p is not None and p!=n: E.append((p,n,math.dist(XY[p],q)))
            p=n
        if cl in('primary','secondary','tertiary','trunk','residential','unclassified','living_street','pedestrian') and min(math.hypot(*q) for q in c)<1300: lines.append((cl,c))
    XY=np.array(XY);e=np.array(E);n=len(XY);M=coo_matrix((e[:,2],(e[:,0].astype(int),e[:,1].astype(int))),shape=(n,n)).tocsr()
    lab=connected_components(M,directed=False)[1];main=np.where(lab==np.bincount(lab).argmax())[0];tr=cKDTree(XY[main])
    s0,si=tr.query((0,0));src=main[si];d,pr=dijkstra(M,directed=False,indices=src,return_predecessors=True)

    # 같은 역·같은 업종에서 좌표 30m 이내 & 이름이 겹치는 중복 엔티티를 하나로 병합한다.
    merged=[]
    for ki in (0,1):
        items=[]
        seen_slug=set()
        for s in (g for g in W['areas'][k] if g[1]==ki):
            if s[3] in seen_slug: continue
            seen_slug.add(s[3])
            x,y=(s[5]-b)*mx,(s[4]-a)*my
            if math.hypot(x,y)>3600: continue
            bk=base_key(s[0])
            hit=None
            for m in items:
                if math.hypot(m['x']-x,m['y']-y)<=30:
                    mbk=m['bk']
                    if bk==mbk or (len(bk)>=2 and len(mbk)>=2 and (bk in mbk or mbk in bk)):
                        hit=m; break
            if hit:
                for mod,txt in s[2].items():
                    if mod not in hit['said'] or len(txt)>len(hit['said'][mod]): hit['said'][mod]=txt
                # 더 짧고 깔끔한 지점명 또는 더 많은 추천을 가진 쪽을 대표로 유지
                clean=re.split(r'\s*\(',s[0])[0] or s[0]
                if len(clean)<len(hit['name']): hit['name']=clean
                hit['slugs'].append(s[3])
            else:
                clean=re.split(r'\s*\(',s[0])[0] or s[0]
                items.append({'name':clean,'ki':ki,'x':x,'y':y,'said':dict(s[2]),'slug':s[3],'slugs':[s[3]],'bk':bk})
        merged.extend(items)

    P=[];K={re.sub(r'[^0-9a-z가-힣]','',re.sub(r'\([^)]*\)','',g[0].lower())) for g in v['names']}
    for m in merged:
        x,y=m['x'],m['y'];h=math.hypot(x,y)
        sd,ni=tr.query((x,y));nn=main[ni];w=float(d[nn]+sd+s0)
        if h>150: rat.append(w/h)
        path=[];q=nn
        while q!=src and q>=0: path.append(XY[q]);q=pr[q]
        path.append(XY[src]);pl=shapely.LineString([(x,y)]+[tuple(z) for z in path]).simplify(8)
        P.append([m['name'],m['ki'],round(x),round(y),len(m['said']),round(w),[round(c) for z in list(pl.coords) for c in z] if h<1500 else 0,quote(m['said'],m['name'],K),m['slug']])
    P.sort(key=lambda p:(-p[4],p[5]))

    # 정부 상가정보(src=0) 기준 역 반경 515m(도보 10분 생존권) 안 보통 가게 수 집계
    near_shops=sum(1 for r in SHOPS if r['area']==k and r['src']==0 and math.hypot((r['lng']-b)*mx,(r['lat']-a)*my)<=515)

    st={'m':'','r':''}
    for cl,c in lines:
        l=shapely.LineString(c).intersection(shapely.Point(0,0).buffer(1300)).simplify(7) if len(c)>1 else None
        if l is None or l.is_empty: continue
        for g in getattr(l,'geoms',[l]):
            if g.geom_type!='LineString' or g.length<25: continue
            c=[(round(x),round(-y)) for x,y in g.coords]; st['m' if cl in('primary','secondary','tertiary','trunk') else 'r']+='M%d %d'%c[0]+'l'+' '.join('%d %d'%(c[j+1][0]-c[j][0],c[j+1][1]-c[j][1]) for j in range(len(c)-1))
    out.append({'slug':k,'st':v['st'],'q':v['q'],'lat':a,'lng':b,'near':near_shops,'p':P,'m':st['m'],'r':st['r']})
    print(v['st'],len(P),'주변515m상가',near_shops)

r=np.array(rat);pct=np.percentile(r,[5,25,50,75,95]).round(2)
print('실제 길 ÷ 직선거리',pct)
json.dump({'week':W['week'],'road_med':round(float(np.median(r)),2),'road_max':round(float(np.max(r)),2),'areas':out},open('data/late.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
