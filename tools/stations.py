"""지하철·기차역, 공원·명소·학교, 동네 이름과 위치를 Overture Maps(원본 OpenStreetMap)에서 받아 cache/stations.json에 둔다."""
import json,os,sys,concurrent.futures as C
import pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc
sys.path.insert(0,'tools')
from places import S,REL,BOX
def groups(p):
    m=pq.ParquetFile(p,filesystem=S).metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}; g=[]
    for r in range(m.num_row_groups):
        x0,x1,y0,y1=(m.row_group(r).column(ix['bbox.'+k]).statistics for k in('xmin','xmax','ymin','ymax'))
        if x1.max>=BOX[0] and x0.min<=BOX[2] and y1.max>=BOX[1] and y0.min<=BOX[3]: g.append((p,r))
    return g
def read(a):
    t=pq.ParquetFile(a[0],filesystem=S).read_row_group(a[1],columns=['names','subtype','class','bbox']);kind='division' if 'theme=divisions' in a[0] else 'use' if 'land_use' in a[0] else 'transit'
    if kind=='transit': t=t.filter(pc.is_in(t['subtype'],pc.pa.array(['transit','airport'])))
    R=[]
    for r in t.to_pylist():
        n=(r['names'] or {}).get('primary');b=r['bbox']
        if not n or not(BOX[0]<b['xmin']<BOX[2] and BOX[1]<b['ymin']<BOX[3]): continue
        c=r['class'] or '';u=r['subtype'] or ''
        if kind=='transit' and 'station' not in c and 'airport' not in c: continue
        if kind=='division' and u not in('neighborhood','macrohood','microhood','locality','localadmin','county'): continue
        if kind=='use' and u not in('park','entertainment','education','recreation','medical','pedestrian','protected','religious','landfill','managed'): continue
        R.append([n,c if kind=='transit' else kind,(b['ymin']+b['ymax'])/2,(b['xmin']+b['xmax'])/2])
    return R
if __name__=='__main__':
    F=[f.path for t in('theme=base/type=infrastructure/','theme=base/type=land_use/','theme=divisions/type=division/') for f in S.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{REL}/{t}'))]
    with C.ThreadPoolExecutor(12) as T:
        J=[g for G in T.map(groups,F) for g in G];O=[r for L in T.map(read,J) for r in L]
    os.makedirs('cache',exist_ok=True);json.dump(O,open('cache/stations.json','w',encoding='utf-8'),ensure_ascii=False);print(len(J),'덩이',len(O))
