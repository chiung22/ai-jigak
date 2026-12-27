"""역 둘레의 길(OpenStreetMap, Overture Maps)을 받아 cache/roads.parquet에 둔다."""
import os,json,concurrent.futures as C
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc
REL='2026-12-16.0'; D=.031
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
A=json.load(open('data/names.json'))['areas']; B=[(v['lng']-D,v['lat']-D*.82,v['lng']+D,v['lat']+D*.82) for v in A.values()]
F=[f.path for f in S.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{REL}/theme=transportation/type=segment/'))]
def groups(p):
    m=pq.ParquetFile(p,filesystem=S).metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}; g=[]
    for r in range(m.num_row_groups):
        q=[m.row_group(r).column(ix['bbox.'+k]).statistics for k in('xmin','ymin','xmax','ymax')]
        if any(q[0].min<=b[2] and q[2].max>=b[0] and q[1].min<=b[3] and q[3].max>=b[1] for b in B): g.append((p,r))
    return g
def read(a):
    t=pq.ParquetFile(a[0],filesystem=S).read_row_group(a[1],columns=['geometry','class','subtype','bbox']); b=t['bbox'].combine_chunks(); f=lambda k:pc.struct_field(b,k); keep=None
    for q in B:
        z=pc.and_(pc.and_(pc.less_equal(f('xmin'),q[2]),pc.greater_equal(f('xmax'),q[0])),pc.and_(pc.less_equal(f('ymin'),q[3]),pc.greater_equal(f('ymax'),q[1]))); keep=z if keep is None else pc.or_(keep,z)
    return t.filter(keep).select(['geometry','class','subtype'])
if __name__=='__main__':
    with C.ThreadPoolExecutor(12) as T:
        J=[g for G in T.map(groups,F) for g in G]; t=pa.concat_tables(list(T.map(read,J)),promote_options='default')
    os.makedirs('cache',exist_ok=True); pq.write_table(t,'cache/roads.parquet'); print(t.num_rows)
