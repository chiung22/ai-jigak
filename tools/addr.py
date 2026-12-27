"""주소로 위치를 찾게, 정부 상가정보의 도로명·지번 주소와 좌표를 이름마다 묶어 site/addr/<번호>.gz에 둔다. 길 이름의 해시로 1024묶음이라, 찾을 때 묶음 하나만 받는다.
{길 이름:[[시군구,[본번,부번,위도차,경도차,...]],...]}. 상가가 없는 길은 길 지도에서 가운데 자리만 넣는다(본번 0)."""
import collections,glob,gzip,json,os,re,shutil
import pyarrow.parquet as pq,shapely
def h(s):
    v=0
    for c in s: v=(v*31+ord(c))&0xffffffff
    return v%1024
if __name__=='__main__':
    G=collections.defaultdict(lambda:collections.defaultdict(list));t=pq.read_table('cache/addr.parquet').to_pydict();near=collections.defaultdict(set)
    for s,g,r,a,b,y,x in zip(*(t[k] for k in('sido','gu','road','a','b','lat','lng'))):
        if a<1: continue
        s=re.sub('특별자치시|특별자치도|통합특별시|특별시|광역시|도$','',s);s={'충청북':'충북','충청남':'충남','전라북':'전북','전라남':'전남','경상북':'경북','경상남':'경남'}.get(s,s)
        if s=='전남광주': s='광주' if g in('동구','서구','남구','북구','광산구') else '전남'
        G[r][(s+' '+g).strip()].append((a,b,round(y*1e5),round(x*1e5)));near[r].add((round(y*20),round(x*20)))
    extra=collections.defaultdict(list)
    for f in glob.glob('cache/kr/*.parquet'):
        q=pq.read_table(f,columns=['name','geometry']);q=q.filter(q['name'].is_valid())
        for n,w in zip(q['name'].to_pylist(),q['geometry'].to_pylist()):
            if re.fullmatch(r'[가-힣0-9·.]+(로|길)',n): c=shapely.from_wkb(w).interpolate(.5,normalized=True);extra[n].append((c.y,c.x))
    for n,P in extra.items():
        C=collections.defaultdict(list)
        for y,x in P:
            if not any((round(y*20)+i,round(x*20)+j) in near[n] for i in(-1,0,1) for j in(-1,0,1)): C[round(y*10),round(x*10)].append((y,x))
        for L in C.values(): y,x=sorted(L)[len(L)//2];G[n][''].append((0,0,round(y*1e5),round(x*1e5)))
    S=collections.defaultdict(dict)
    for r,A in G.items():
        O=[]
        for g,L in A.items():
            for M in ([[x] for x in L] if not g else [sorted(L)]):
                v=[];p=(0,0)
                for a,b,y,x in M: v+=(a,b,y-p[0],x-p[1]);p=(y,x)
                O.append([g,v])
        S[h(r)][r]=O
    shutil.rmtree('site/addr',ignore_errors=True);os.makedirs('site/addr');n=0;big=0
    for k,o in S.items():
        z=gzip.compress(json.dumps(o,ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0);n+=len(z);big=max(big,len(z));open(f'site/addr/{k}.gz','wb').write(z)
    print(len(G),'이름',n//2**20,'MB, 가장 큰 묶음',big//1024,'KB');print({s.split()[0] for A in G.values() for s in A if s})
