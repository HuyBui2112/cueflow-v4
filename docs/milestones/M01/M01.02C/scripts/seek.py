"""Isolated decode probe. Run from M01.02C with Python, PyAV and ffmpeg."""
import av, bisect, csv, random, statistics, subprocess, tempfile, time, zlib, sys
from fractions import Fraction as F
from pathlib import Path

def signature(frame):
    y = frame.planes[0]
    return zlib.crc32(b''.join(bytes(memoryview(y)[i*y.line_size:i*y.line_size+frame.width])
                               for i in range(frame.height)))

def measure(path, writer):
    with av.open(path) as c:
        truth = [(f.pts, signature(f)) for f in c.decode(video=0)]
        tick = c.streams.video[0].time_base
        tick = F(tick.numerator, tick.denominator)
    pts = [p for p, _ in truth]
    assert set((b-a)*tick*1000 for a,b in zip(pts,pts[1:])) == {20,60}
    rng = random.Random(44)
    targets = [13,3200,4013,7973,8000,8800] + [rng.randrange(11920) for _ in range(94)]
    print('frames',len(pts),'time_base',tick)
    with av.open(path) as shared:
        times = {'open':[], 'reuse':[]}
        for i,ms in enumerate(targets):
            goal = F(ms,1000)//tick
            expected = truth[bisect.bisect_right(pts,goal)-1]
            for mode in (['open','reuse'] if i%2==0 else ['reuse','open']):
                start = time.perf_counter_ns()
                c = shared if mode=='reuse' else av.open(path)
                try:
                    stream = c.streams.video[0]
                    c.seek(goal, stream=stream, backward=True)
                    candidate = None
                    for frame in c.decode(video=0):
                        if frame.pts > goal: break
                        candidate = frame
                        if frame.pts == goal: break
                    elapsed = (time.perf_counter_ns()-start)/1e6
                    actual = candidate.pts, signature(candidate)
                    assert actual == expected, (ms,actual,expected)
                    writer.writerow([i,mode,ms,expected[0],actual[0],actual[1],round(elapsed,4)])
                    times[mode].append(elapsed)
                finally:
                    if c is not shared: c.close()
    for mode, vals in times.items():
        print(mode,len(vals),'P50 ms',round(statistics.median(vals),3),'P95 ms',round(sorted(vals)[94],3))

if __name__=='__main__':
    if not __debug__: raise RuntimeError('Run without -O')
    print('Python',sys.version.split()[0],'PyAV',av.__version__,av.library_versions)
    print(subprocess.check_output(['ffmpeg','-version'],text=True).splitlines()[0])
    Path('output').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir='.') as tmp:
        path = Path(tmp)/'vfr.mkv'
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=640x360:rate=50:duration=12',
            '-vf',r'select=lt(mod(n\,4)\,2)','-fps_mode','passthrough','-c:v','libx264','-threads','2',
            '-g','50','-keyint_min','50','-sc_threshold','0','-bf','2','-crf','22',str(path)],check=True)
        with open('output/seek.csv','w',newline='') as f:
            w = csv.writer(f)
            w.writerow('id mode target_ms expected_pts actual_pts luma_crc32 latency_ms'.split())
            measure(path,w)
