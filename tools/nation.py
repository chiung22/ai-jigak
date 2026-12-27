"""정부 상가정보(cache/shops.zip) 전국에서 밥집·카페와 주소를 뽑아 cache/food.parquet, cache/addr.parquet에 둔다. 석 달에 한 번이면 된다."""
import concurrent.futures as C,csv,io,re,zipfile
import pyarrow as pa,pyarrow.parquet as pq
CAFE={'카페'};MEAL=re.compile('한식|중식|일식|서양식|동남아시아|기타 간이|기타 외국');NOT=re.compile('구내식당|뷔페|빵|도넛|아이스크림|빙수|떡/|한과|주점')
def read(i):
    z=zipfile.ZipFile('cache/shops.zip');F=set();A={}
    for r in csv.DictReader(io.TextIOWrapper(z.open(z.infolist()[i]),encoding='utf-8-sig',errors='replace')):
        try: a,b=round(float(r['위도']),5),round(float(r['경도']),5)
        except ValueError: continue
        c=r['상권업종소분류명'];m=r['상권업종중분류명']
        if r['상권업종대분류명']=='음식':
            k=0 if c in CAFE else 1 if MEAL.search(m) and not NOT.search(m+c) else 2 # 2는 AI가 부른 가게를 찾을 때만 쓴다
            F.add((r['상호명'].strip(),r['지점명'].strip(),k,a,b,r['시도명'],r['시군구명']))
        try: A.setdefault((r['시도명'],r['시군구명'],r['도로명'].split()[-1],int(r['건물본번지'] or 0),int(r['건물부번지'] or 0)),(a,b))
        except (IndexError,ValueError): pass
        try: A.setdefault((r['시도명'],r['시군구명'],r['법정동명'].split()[-1],int(r['지번본번지'] or 0),int(r['지번부번지'] or 0)),(a,b))
        except (IndexError,ValueError): pass
    return list(F),[(*k,*v) for k,v in A.items()]
if __name__=='__main__':
    I=[i for i,x in enumerate(zipfile.ZipFile('cache/shops.zip').infolist()) if x.filename.endswith('.csv')]
    I.sort(key=lambda i:-zipfile.ZipFile('cache/shops.zip').infolist()[i].file_size)
    with C.ProcessPoolExecutor(4) as T: R=list(T.map(read,I))
    for f,j,n in(('food',0,('name','branch','kind','lat','lng','sido','gu')),('addr',1,('sido','gu','road','a','b','lat','lng'))):
        L=[x for r in R for x in r[j]];pq.write_table(pa.table({k:pa.array(v) for k,v in zip(n,zip(*L))}),f'cache/{f}.parquet',compression='zstd');print(f,len(L))
