"""지하철·기차역 이름과 위치를 Overture Maps(원본 OpenStreetMap)에서 받아 cache/stations.json에 둔다."""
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
    t=pq.ParquetFile(a[0],filesystem=S).read_row_group(a[1],columns=['names','subtype','class','bbox'])
    return [r for r in t.filter(pc.equal(t['subtype'],'transit')).to_pylist() if 'station' in (r['class'] or '') and (r['names'] or {}).get('primary') and BOX[0]<r['bbox']['xmin']<BOX[2] and BOX[1]<r['bbox']['ymin']<BOX[3]]
if __name__=='__main__':
    F=[f.path for f in S.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{REL}/theme=base/type=infrastructure/'))]
    with C.ThreadPoolExecutor(12) as T:
        J=[g for G in T.map(groups,F) for g in G];R=[r for L in T.map(read,J) for r in L]
    O=[[r['names']['primary'],r['class'],(r['bbox']['ymin']+r['bbox']['ymax'])/2,(r['bbox']['xmin']+r['bbox']['xmax'])/2] for r in R]
    os.makedirs('cache',exist_ok=True);json.dump(O,open('cache/stations.json','w',encoding='utf-8'),ensure_ascii=False);print(len(J),'덩이',len(O))
