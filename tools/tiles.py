"""약속 장소가 어디든 화면에서 바로 길을 잴 수 있게, 길을 네모 칸(위도 0.02도, 경도 0.025도)으로 잘라 site/map/에 둔다.
한 줄은 [길이(m), 종류(0 큰길, 1 골목, 2 걷는 길이라 안 그림), 위도, 경도, 다음 점까지의 차이...]이고 좌표는 10만 배 한 정수다. 갈림길에서만 줄을 끊어 양 끝이 이어진다."""
import collections,json,math,os,shutil
import pyarrow.parquet as pq,shapely
BIG={'primary','secondary','tertiary','trunk'};ALLEY={'residential','unclassified','living_street','pedestrian'};SKIP={'motorway','trunk_link','motorway_link'}
if __name__=='__main__':
    A=json.load(open('data/late.json',encoding='utf-8'))['areas'];near=[]
    for o in A:
        k=111320*math.cos(math.radians(o['lat']));near+=[(o['lat'],o['lng'])]+[(o['lat']+p[3]/110950,o['lng']+p[2]/k) for p in o['p']]
    ok={(math.floor((a+i*.018)/.02),math.floor((b+j*.0225)/.025)) for a,b in near for i in(-1,0,1) for j in(-1,0,1)} # 가게에서 2km 안
    G=[(r['class'],[(round(y*1e5),round(x*1e5)) for x,y in shapely.from_wkb(r['geometry']).coords]) for r in pq.read_table('data/roads.parquet').to_pylist() if r['subtype']=='road' and r['class'] not in SKIP]
    use=collections.Counter()
    for _,c in G: use.update(set(c));use[c[0]]+=1;use[c[-1]]+=1
    T=collections.defaultdict(list)
    for cl,c in G:
        t=0 if cl in BIG else 1 if cl in ALLEY else 2;s=0
        for i in range(1,len(c)):
            if use[c[i]]<2 and i<len(c)-1: continue
            q=c[s:i+1];s=i;k=111320*math.cos(math.radians(q[0][0]/1e5))
            m=[(x/1e5*k,y/1e5*110950) for y,x in q];d=sum(math.dist(m[j],m[j+1]) for j in range(len(m)-1));cell=(q[0][0]//2000,q[0][1]//2500)
            if d<.5 and q[0]==q[-1] or cell not in ok: continue
            z=[(round(y/110950*1e5),round(x/k*1e5)) for x,y in shapely.LineString(m).simplify(4).coords] if len(m)>2 else q;z[0]=q[0];z[-1]=q[-1]
            T[cell].append([round(d),t,*z[0],*[v for j in range(1,len(z)) for v in(z[j][0]-z[j-1][0],z[j][1]-z[j-1][1])]])
    shutil.rmtree('site/map',ignore_errors=True);os.makedirs('site/map');n=0;big=0
    for (i,j),L in T.items():
        s=json.dumps(L,separators=(',',':'));n+=len(s);big=max(big,len(s));open(f'site/map/{i}_{j}.json','w').write(s)
    json.dump(sorted(f'{i}_{j}' for i,j in T),open('site/map/index.json','w'),separators=(',',':'))
    print(len(T),'칸',n//1024,'KB, 가장 큰 칸',big//1024,'KB, 줄',sum(map(len,T.values())))
