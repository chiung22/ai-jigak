"""내 위치 칸에서 찾을 이름을 역마다 추려 site/spots/에 둔다. Overture(cache/places.parquet)에서 역 2.5km 안, 믿을 만한 곳만 쓴다."""
import json,math,os,re,sys
import pyarrow.parquet as pq
sys.path.insert(0,'.')
from build import AT
from locate import km
if __name__=='__main__':
    A=json.load(open('data/names.json'))['areas'];T=[(r['names']['primary'].strip(),r['bbox']['ymin'],r['bbox']['xmin'],r['confidence'] or 0,r['basic_category']) for r in pq.read_table('cache/places.parquet').to_pylist() if (r['names'] or {}).get('primary') and r['operating_status']!='permanently_closed']
    os.makedirs('site/spots',exist_ok=True)
    for k,v in A.items():
        L=[]
        for n,a,b,c,t in T:
            if abs(a-v['lat'])>.03 or not re.search('[가-힣]',n) or len(n)>28 or km(a,b,v['lat'],v['lng'])>2.5: continue
            st=t=='train_station' and re.search('역( |$|\\()',n)
            if c>=.9 or (st and c>=.75): L.append((not st,-c,n,round((b-v['lng'])*111320*math.cos(math.radians(v['lat']))),round((a-v['lat'])*110950)))
        out=[];seen=set()
        for _,_,n,x,y in sorted(L):
            if n not in seen and len(out)<6000: seen.add(n);out.append([n,x,y])
        f=f'site/spots/{AT[k]}.json';json.dump(out,open(f,'w'),ensure_ascii=False,separators=(',',':'));print(v['st'],len(out),os.path.getsize(f)//1024,'KB',[o[0] for o in out[:6]])
