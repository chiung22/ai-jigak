"""전국 길을 Overture Maps(원본 OpenStreetMap)에서 받아 cache/kr/에 덩이째 둔다. 석 달에 한 번이면 된다."""
import concurrent.futures as C,os,shutil,sys
import pyarrow.compute as pc,pyarrow.parquet as pq
sys.path.insert(0,'tools')
import roads as R
R.B=[(126.0,33.1,129.7,38.65)]
def one(a):
    t=pq.ParquetFile(a[0],filesystem=R.S).read_row_group(a[1],columns=['geometry','class','subtype','bbox','names']);b=t['bbox'].combine_chunks();f=lambda k:pc.struct_field(b,k);q=R.B[0]
    t=t.filter(pc.and_(pc.and_(pc.less_equal(f('xmin'),q[2]),pc.greater_equal(f('xmax'),q[0])),pc.and_(pc.less_equal(f('ymin'),q[3]),pc.greater_equal(f('ymax'),q[1]))))
    t=t.filter(pc.equal(t['subtype'],'road'));n=pc.struct_field(t['names'].combine_chunks(),'primary') if t.num_rows else None
    if t.num_rows: pq.write_table(t.select(['geometry','class']).append_column('name',n),f'cache/kr/{os.path.basename(a[0])[:10]}-{a[1]}.parquet',compression='zstd')
    return t.num_rows
if __name__=='__main__':
    shutil.rmtree('cache/kr',ignore_errors=True);os.makedirs('cache/kr')
    with C.ThreadPoolExecutor(12) as T:
        J=[g for G in T.map(R.groups,R.F) for g in G];print(len(J),'덩이',flush=True);print(sum(T.map(one,J)))
