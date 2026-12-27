"""AI 답을 붙여 넣었을 때 가게를 더 잘 찾게, site/map에 없는 가게(빵집·술집·디저트, Overture에만 있는 곳)를 같은 칸으로 잘라 site/names/<위>_<경>.gz에 둔다.
한 줄은 [이름, 종류(1 밥집·술집, 0 카페·빵집), 위도, 경도]이고 좌표는 10만 배 한 정수다. 석 달에 한 번, tools/tiles.py 다음에 돌린다."""
import collections,concurrent.futures as C,gzip,json,math,os,re,shutil
import pyarrow.compute as pc,pyarrow.parquet as pq
from shops import FOOD
SWEET=re.compile('cafe|coffee|bak|dessert|tea|donut|bagel|ice|pastry',re.I)
BREAD=re.compile('빵|베이커리|제과|과자|디저트|케이크|케익|도넛|도너츠|와플|젤라|아이스크림|빙수|크로플|구움|떡|다방|커피|카페|찻집|티룸|coffee|cafe|bakery|cake|dessert',re.I)
nm=lambda s:re.sub(r'[^0-9a-z가-힣]','',s.lower())
def write(a):
    k,L=a;z=gzip.compress(json.dumps(L,ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0);open(f'site/names/{k}.gz','wb').write(z);return len(z)
def had(k): return k,[(nm(x[0]),x[2],x[3]) for x in json.loads(gzip.open(f'site/map/{k}.gz').read())['s']]
if __name__=='__main__':
    K=[f[:-3] for f in os.listdir('site/map') if f.endswith('.gz')];seen=collections.defaultdict(list);F=collections.defaultdict(list)
    with C.ProcessPoolExecutor() as X:
        for k,L in X.map(had,K,chunksize=64):
            for n,a,b in L: seen[n].append((a,b))
        K=set(K)
        def add(n,kind,la,ln):
            q=nm(n);k=f'{math.floor(la/.02)}_{math.floor(ln/.025)}'
            if len(q)<2 or k not in K or not re.search('[가-힣a-z]',q): return
            a,b=round(la*1e5),round(ln*1e5)
            if any(abs(a-x)<60 and abs(b-y)<70 for x,y in seen[q]): return
            seen[q].append((a,b));F[k].append([n[:30],kind,a,b])
        t=pq.read_table('cache/food.parquet',filters=[('kind','=',2)]).to_pydict()
        for n,b,la,ln in sorted(zip(t['name'],t['branch'],t['lat'],t['lng'])): add(n+' '+b if b and b not in n else n,0 if BREAD.search(n) else 1,la,ln)
        g=len(seen);t=pq.read_table('cache/places.parquet');t=t.filter(pc.not_equal(pc.fill_null(t['operating_status'],''),'permanently_closed'))
        N=t['names'].combine_chunks().field('primary').to_pylist();B=t['bbox'].combine_chunks()
        for n,c,la,ln in sorted((n,c,la,ln) for n,c,la,ln in zip(N,t['basic_category'].to_pylist(),B.field('ymin').to_pylist(),B.field('xmin').to_pylist()) if n and c and FOOD.search(c)): add(n,0 if SWEET.search(c) else 1,la,ln)
        shutil.rmtree('site/names',ignore_errors=True);os.makedirs('site/names');S=list(X.map(write,((k,F.get(k,[])) for k in sorted(K)),chunksize=64)) # 빈 칸도 둬서 없는 주소를 부르지 않게 한다
    print(len(F),'칸',sum(map(len,F.values())),'곳',sum(S)//1024,'KB, 가장 큰 칸',max(S)//1024,'KB')
