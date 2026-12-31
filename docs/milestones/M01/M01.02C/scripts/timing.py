"""Pure reference arithmetic, milliseconds. Run from M01.02C."""
from fractions import Fraction as F
from pathlib import Path
import csv, sys

def inverse(t, speed):
    # Same two clips as M01.02B. Gaps outside the document.
    x = t * speed
    if 0 <= x < 4000: return 0, 13 + x
    if 4000 <= x < 8000: return 1, 7973 + x-4000
    return None

def forward(i, src, speed):
    offset = src - (13,7973)[i]
    if not 0 <= offset < 4000: raise ValueError('outside clip')
    return (4000*i + offset)/speed

def main():
    matrix = Path(sys.argv[1]) if len(sys.argv)>1 else Path('../M01.02B/evidence/matrix.csv')
    with matrix.open(encoding='utf-8-sig') as f: rows = list(csv.DictReader(f))
    seen = set()
    for r in rows:
        key = tuple(r[k] for k in 'engine rate speed keep marker'.split())
        assert key not in seen
        seen.add(key)
        speed = F(r['speed'])
        i,src = [(0,3200),(1,8000),(1,8800)][int(r['marker'])-1]
        t = forward(i,src,speed)
        assert t == F(r['exact_ms']) and round(t)==int(r['srt_ms'])
        assert inverse(t,speed)==(i,src)
    assert len(seen)==72
    print('72/72 expected SRT starts and inverse mappings match M01.02B')
    for s in (F(4,5),F(1),F(5,4)):
        join = 4000/s
        assert inverse(join-F(1,1000),s)[0]==0
        assert inverse(join,s)==(1,7973)
        assert inverse(join+F(1,1000),s)[0]==1
        assert inverse(8000/s,s) is None and inverse(-1,s) is None
    print('15/15 boundary and gap checks passed')
    # Toy sequence, 1000 consecutive single-frame cuts at 30000/1001 fps.
    for rate in [44100,48000]:
        d = F(1001,30000)*rate
        edges = [round(i*d) for i in range(1001)]
        lengths = [b-a for a,b in zip(edges,edges[1:])]
        assert sum(lengths)==round(1000*d)
        print(rate,'Hz: per-clip rounding error in samples',1000*round(d)-edges[-1],
              'absolute-boundary rounding error in samples',sum(lengths)-edges[-1])
if __name__=='__main__':
    if not __debug__: raise RuntimeError('Run without -O')
    main()
