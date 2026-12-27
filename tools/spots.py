"""내 위치와 약속 칸에서 찾을 이름을 site/spots.json 하나에 둔다. 역은 전부, 동네·공원·명소는 추천 가게 5km 안, 가게는 동네 한가운데 2.5km 안의 믿을 만한 곳만 쓴다."""
import json,os,re,sys
import pyarrow.parquet as pq
sys.path.insert(0,'.')
from locate import km
BIG={'shopping_mall','department_store','college_university','museum','amusement_park','event_or_party_service','park','library','government_office','historic_site','stadium_arena','art_gallery','music_venue','hotel'}
if __name__=='__main__':
    A=json.load(open('data/names.json'))['areas'].values();S=[(x[2],x[3]) for x in json.load(open('site/shops.json'))];L=[]
    G={(round(a,2),round(b,2)) for a,b in S};near=lambda a,b:any((round(a+i/100,2),round(b+j/100,2)) in G for i in range(-4,5) for j in range(-4,5)) # 가게에서 4~5km 안
    ko=lambda n:re.search('[가-힣]',n) and 1<len(n)<=28
    for n,c,a,b in json.load(open('cache/stations.json',encoding='utf-8')):
        n=re.sub(r'\s*\(.*','',n).strip()
        if not ko(n) or c=='bus_station': continue
        if 'station' in c: L.append((0,0,n if n.endswith('역') else n+'역',round(a,5),round(b,5)))
        elif near(a,b): L.append((1 if c=='division' else 2,0,n,round(a,5),round(b,5)))
    for r in pq.read_table('cache/places.parquet').to_pylist():
        n=((r['names'] or {}).get('primary') or '').strip();a,b,c,t=r['bbox']['ymin'],r['bbox']['xmin'],r['confidence'] or 0,r['basic_category']
        if c<.85 or t=='train_station' or r['operating_status']=='permanently_closed' or not ko(n): continue
        if t in BIG and near(a,b) or c>=.95 and any(abs(a-v['lat'])<.03 and km(a,b,v['lat'],v['lng'])<=2.5 for v in A): L.append((2 if t in BIG else 3,-c,n,round(a,5),round(b,5)))
    out=[];seen={}
    for _,_,n,a,b in sorted(L):
        if any(km(a,b,x,y)<1.5 for x,y in seen.get(n,[])): continue
        seen.setdefault(n,[]).append((a,b));out.append([n,a,b])
    f='site/spots.json';json.dump(out,open(f,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print(len(out),'곳, 역',len({x[2] for x in L if not x[0]}),'동네',sum(x[0]==1 for x in L),os.path.getsize(f)//1024,'KB')
