"""Overture Maps 가게 위치를 받아 cache/places.parquet에 둔다."""
import os,concurrent.futures as C
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc
REL='2026-12-16.0'; BOX=(126.7,35.0,129.3,37.75)
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
F=[f.path for f in S.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{REL}/theme=places/type=place/'))]
def groups(p):
    m=pq.ParquetFile(p,filesystem=S).metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}; g=[]
    for r in range(m.num_row_groups):
        x,y=(m.row_group(r).column(ix['bbox.'+k]).statistics for k in('xmin','ymin'))
        if x.max>=BOX[0] and x.min<=BOX[2] and y.max>=BOX[1] and y.min<=BOX[3]: g.append((p,r))
    return g
def read(a):
    t=pq.ParquetFile(a[0],filesystem=S).read_row_group(a[1],columns=['names','basic_category','bbox','confidence','operating_status']); b=t['bbox'].combine_chunks(); x,y=pc.struct_field(b,'xmin'),pc.struct_field(b,'ymin')
    return t.filter(pc.and_(pc.and_(pc.greater(x,BOX[0]),pc.less(x,BOX[2])),pc.and_(pc.greater(y,BOX[1]),pc.less(y,BOX[3]))))
if __name__=='__main__':
    with C.ThreadPoolExecutor(12) as T:
        J=[g for G in T.map(groups,F) for g in G]; t=pa.concat_tables(list(T.map(read,J)),promote_options='default')
    os.makedirs('cache',exist_ok=True); pq.write_table(t,'cache/places.parquet'); print(t.num_rows)
