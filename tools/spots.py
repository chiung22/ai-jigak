"""내 위치 칸에서 찾을 이름을 site/spots.json 하나에 둔다. 역은 cache/stations.json에서 전부, 나머지는 Overture(cache/places.parquet)에서 8개 역 2.5km 안의 믿을 만한 곳만 쓴다."""
import json,os,re,sys
import pyarrow.parquet as pq
sys.path.insert(0,'.')
from locate import km
if __name__=='__main__':
    A=json.load(open('data/names.json'))['areas'].values();L=[]
    for n,c,a,b in json.load(open('cache/stations.json',encoding='utf-8')):
        n=re.sub(r'\s*\(.*','',n).strip()
        if c!='bus_station' and re.search('[가-힣]',n): L.append((0,0,n if n.endswith('역') else n+'역',round(a,5),round(b,5)))
    st=len({x[2] for x in L})
    for r in pq.read_table('cache/places.parquet').to_pylist():
        n=((r['names'] or {}).get('primary') or '').strip();a,b,c=r['bbox']['ymin'],r['bbox']['xmin'],r['confidence'] or 0
        if c<.9 or r['basic_category']=='train_station' or r['operating_status']=='permanently_closed' or not re.search('[가-힣]',n) or len(n)>28: continue
        if any(abs(a-v['lat'])<.03 and km(a,b,v['lat'],v['lng'])<=2.5 for v in A): L.append((1,-c,n,round(a,5),round(b,5)))
    out=[];seen={}
    for _,_,n,a,b in sorted(L):
        if any(km(a,b,x,y)<1.5 for x,y in seen.get(n,[])): continue
        seen.setdefault(n,[]).append((a,b));out.append([n,a,b])
    f='site/spots.json';json.dump(out,open(f,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print(len(out),'곳, 역',st,os.path.getsize(f)//1024,'KB')
