"""약속 장소가 전국 어디든 화면에서 길을 재고 가까운 가게를 찾을 수 있게, 길과 가게를 네모 칸(위도 0.02도, 경도 0.025도)으로 잘라 site/map/<위>_<경>.gz에 둔다.
r 한 줄은 [길이(m), 종류(0 큰길, 1 골목, 2 걷는 길이라 안 그림), 위도, 경도, 다음 점까지의 차이...]이고 좌표는 10만 배 한 정수다. 갈림길에서만 끊어 양 끝이 이어진다.
s는 정부 상가정보의 밥집(1)과 카페(0) [이름, 종류, 위도, 경도]다. 석 달에 한 번, cache/kr과 cache/food.parquet을 새로 받았을 때만 돌린다."""
import collections,glob,gzip,json,math,os,re,shutil,sys
import concurrent.futures as C,numpy as np
import pyarrow as pa,pyarrow.parquet as pq,shapely
BIG={'primary','secondary','tertiary','trunk'};ALLEY={'residential','unclassified','living_street','pedestrian'};SKIP={'motorway','trunk_link','motorway_link'}
nm=lambda s:re.sub(r'\W','',s.lower())
def write(a):
    k,R,S=a;s=json.dumps({'r':R,'s':S},ensure_ascii=False,separators=(',',':')).encode();z=gzip.compress(s,9,mtime=0);open(f'site/map/{k}.gz','wb').write(z);return len(z),len(s)
if __name__=='__main__':
    F=collections.defaultdict(list);seen=collections.defaultdict(list)
    t=pq.read_table('cache/food.parquet').to_pydict()
    for n,b,k,la,ln in sorted(zip(t['name'],t['branch'],t['kind'],t['lat'],t['lng'])):
        if k>1 or not n: continue
        n=(n+' '+b if b and b not in n else n)[:30];q=nm(n)
        if any(abs(la-x)<5e-4 and abs(ln-y)<6e-4 for x,y in seen[q]): continue
        seen[q].append((la,ln));F[math.floor(la/.02),math.floor(ln/.025)].append([n,k,round(la*1e5),round(ln*1e5)])
    n=collections.Counter({c:len(v) for c,v in F.items()});ok={c for c,v in n.items() if v>=8}|{(i+x,j+y) for (i,j),v in n.items() if v>=40 for x in(-1,0,1) for y in(-1,0,1)}
    A=json.load(open('data/late.json',encoding='utf-8'))['areas']
    for o in A:
        k=111320*math.cos(math.radians(o['lat']))
        for p in o['p']: ok|={(math.floor((o['lat']+p[3]/110950)/.02)+x,math.floor((o['lng']+p[2]/k)/.025)+y) for x in(-1,0,1) for y in(-1,0,1)}
    T=pa.concat_tables([pq.read_table(f) for f in sorted(glob.glob('cache/kr/*.parquet'))]);cl=np.array([0 if c in BIG else 1 if c in ALLEY else 3 if c in SKIP else 2 for c in T['class'].to_pylist()],np.int8)
    g=shapely.from_wkb(T['geometry'].to_numpy(zero_copy_only=False));m=cl<3;b=shapely.bounds(g);W=np.zeros((2200,1500),bool)
    for i,j in ok:
        if 1600<=i<2200 and 5000<=j<5400: W[i-1500+0,j-5000]=True
    q=lambda y,x:W[np.clip(np.floor(y/.02).astype(int)-1500,0,2199),np.clip(np.floor(x/.025).astype(int)-5000,0,1499)]
    m&=q(b[:,1],b[:,0])|q(b[:,3],b[:,2])|q(b[:,1],b[:,2])|q(b[:,3],b[:,0])|((b[:,3]-b[:,1]>.02)|(b[:,2]-b[:,0]>.025));g=g[m];cl=cl[m]
    xy,ix=shapely.get_coordinates(g,return_index=True);Y=np.round(xy[:,1]*1e5).astype(np.int64);X=np.round(xy[:,0]*1e5).astype(np.int64);N=len(Y)
    first=np.r_[True,ix[1:]!=ix[:-1]];last=np.r_[first[1:],True];_,inv,cnt=np.unique(Y*10**8+X,return_inverse=True,return_counts=True)
    cut=(cnt[inv]>1)&~first&~last # 갈림길: 여러 줄이 함께 쓰는 점
    # 갈림길 점은 앞 조각의 끝이자 뒤 조각의 처음이라 두 번 쓴다
    I=np.repeat(np.arange(N),1+cut);start=np.r_[True,I[1:]==I[:-1]]|first[I]&np.r_[True,I[1:]!=I[:-1]];pid=np.cumsum(start)-1;P=pid[-1]+1;s=np.flatnonzero(start);size=np.diff(np.r_[s,len(I)])
    good=size>1;keep=good[pid];I=I[keep];pid=(np.cumsum(good)-1)[pid[keep]];s=np.flatnonzero(np.r_[True,pid[1:]!=pid[:-1]]);y,x=Y[I],X[I];c=cl[ix[I[s]]]
    k=111320*np.cos(np.radians(y[s]/1e5));L=shapely.linestrings(np.c_[(x-x[s][pid])/1e5*k[pid],(y-y[s][pid])/1e5*110950],indices=pid);d=shapely.length(L);Z=shapely.simplify(L,4)
    z,zi=shapely.get_coordinates(Z,return_index=True);zx=np.round(z[:,0]/k[zi]*1e5).astype(int)+x[s][zi];zy=np.round(z[:,1]/110950*1e5).astype(int)+y[s][zi]
    zs=np.flatnonzero(np.r_[True,zi[1:]!=zi[:-1]]);ze=np.r_[zs[1:],len(zi)];id_=zi[zs];R=collections.defaultdict(list);zx=zx.tolist();zy=zy.tolist();cy=(y[s]//2000).tolist();cx=(x[s]//2500).tolist();D=np.round(d).astype(int).tolist();c=c.tolist()
    for a,e,i in zip(zs.tolist(),ze.tolist(),id_.tolist()):
        if (cy[i],cx[i]) not in ok or D[i]<1 and e-a<3 and zx[a]==zx[e-1] and zy[a]==zy[e-1]: continue
        r=[D[i],c[i],zy[a],zx[a]]
        for j in range(a+1,e): r+=(zy[j]-zy[j-1],zx[j]-zx[j-1])
        R[cy[i],cx[i]].append(r)
    shutil.rmtree('site/map',ignore_errors=True);os.makedirs('site/map');K=sorted(ok&(set(R)|set(F)))
    with C.ProcessPoolExecutor(4) as T: B=list(T.map(write,((f'{i}_{j}',R.get((i,j),[]),F.get((i,j),[])) for i,j in K),chunksize=50))
    ix=collections.defaultdict(list)
    for i,j in K: ix[i].append(j)
    json.dump(ix,open('site/map/index.json','w'),separators=(',',':'))
    print(len(K),'칸',sum(a for a,_ in B)//2**20,'MB(풀면',sum(b for _,b in B)//2**20,'MB), 가장 큰 칸',max(B)[0]//1024,'KB, 길',sum(map(len,R.values())),'가게',sum(len(F.get(k,[])) for k in K),'/',sum(n.values()))
