"""정부 상가정보(cache/shops.zip)와 Overture(cache/places.parquet)에서 역 4km 안 음식점만 추려 data/shops.parquet에 둔다.
석 달에 한 번, 상가정보가 새로 나올 때만 돌리면 된다."""
import csv,io,json,re,zipfile
import pyarrow as pa, pyarrow.parquet as pq
from locate import key,km
FOOD=re.compile('cafe|coffee|bak|dessert|restaurant|food|tea|donut|bagel|ice|pastry|brunch|bar|eat|bbq|noodle|dining',re.I)
def government(A):
    L={k:[] for k in A};z=zipfile.ZipFile('cache/shops.zip')
    for i in z.infolist():
        n=i.filename
        try: n=n.encode('cp437').decode('cp949')
        except UnicodeError: pass
        if not n.endswith('.csv') or not re.search('서울|부산',n): continue
        for r in csv.DictReader(io.TextIOWrapper(z.open(i),encoding='utf-8-sig',errors='replace')):
            if r['상권업종대분류명']!='음식': continue
            a,b=float(r['위도']),float(r['경도'])
            for k,v in A.items():
                if abs(a-v['lat'])<.036 and abs(b-v['lng'])<.045: L[k].append((a,b,key(r['상호명']),key(r['상호명']+r['지점명'])))
    return L
def overture():
    for r in pq.read_table('cache/places.parquet').to_pylist():
        n=(r['names'] or {}).get('primary')
        if n and FOOD.search(r['basic_category'] or '') and r['operating_status']!='permanently_closed': yield r['bbox']['ymin'],r['bbox']['xmin'],key(n),key(n)
if __name__=='__main__':
    A=json.load(open('data/names.json'))['areas'];G=government(A);O=list(overture())
    R={(k,s,round(p[0],6),round(p[1],6),p[2],p[3]) for k,v in A.items() for s,L in((0,G[k]),(1,O)) for p in L if km(p[0],p[1],v['lat'],v['lng'])<4}
    c=list(zip(*sorted(R)));pq.write_table(pa.table({n:pa.array(x) for n,x in zip(('area','src','lat','lng','name','full'),c)}),'data/shops.parquet',compression='zstd');print(len(R))
