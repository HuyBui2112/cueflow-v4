"""Local input only. Logs use aliases. Run from M01.02B."""
import csv
import ctypes as ct
import json
import random
import subprocess as sp
import sys
import time
from fractions import Fraction
from pathlib import Path
from tempfile import TemporaryDirectory

e = Path("evidence")
ff = ["ffmpeg", "-v", "error", "-nostdin"]
gpu = ["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"]
video = ["-map", "0:v", "-vf", "scale=64:36,format=gray", "-fps_mode", "passthrough",
         "-f", "rawvideo", "-"]
audio = ["-ac", "1", "-ar", "44100"]
kernel = ct.WinDLL("kernel32")
kernel.OpenProcess.restype = ct.c_void_p


def read(args):
    return sp.check_output(args)


def memory():
    return int(read(gpu).splitlines()[0])


def render(args):
    before = memory()
    start = time.perf_counter()
    with sp.Popen(args) as p:
        handle = ct.c_void_p(kernel.OpenProcess(0x410, False, p.pid))
        assert handle
        # PROCESS_MEMORY_COUNTERS, DWORD cb, DWORD faults, then eight SIZE_T.
        counters = (ct.c_size_t * 9)()
        samples = []
        try:
            while p.poll() is None:
                samples.append(memory())
            assert p.returncode == 0
            assert ct.WinDLL("psapi").GetProcessMemoryInfo(handle, counters, ct.sizeof(counters))
        finally:
            kernel.CloseHandle(handle)
    return round(time.perf_counter()-start, 3), counters[1], before, max(samples), len(samples)


def probe(file):
    return json.loads(read(["ffprobe", "-v", "error", "-show_entries",
                            "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,start_time,duration",
                            "-of", "json", file]))["streams"]


def test(name, path, voice, folder, writer):
    meta = probe(path)
    print(name, meta, probe(voice) if voice != path else "embedded", flush=True)
    length = int(float(meta[0]["duration"]))
    starts = [2, length//2, length-4]
    manifest = e/f"{name}.json"
    manifest.write_text(json.dumps([dict(video="SOURCE", audio="VOICE" if voice != path else "SOURCE",
                                         start=t, end=t+2) for t in starts], indent=2))
    clips = json.loads(manifest.read_text())
    refs = {"SOURCE": path, "VOICE": voice}
    args = ff.copy()
    graph = ""
    for i,c in enumerate(clips):
        for key in ("video","audio"):
            args += ["-ss", str(c["start"]), "-t", str(c["end"]-c["start"]), "-i", refs[c[key]]]
        graph += f"[{2*i}:v][{2*i+1}:a]"
    out = folder/f"{name}.mkv"
    stats = render(args+["-filter_complex", graph+"concat=n=3:v=1:a=1[v][a]", "-map", "[v]",
                         "-map", "[a]", "-c:v", "ffv1", *audio, "-c:a", "pcm_s16le", out])
    print(name, probe(out), stats, flush=True)
    frames = read(ff+["-i", out]+video)
    pcm = read(ff+["-i", out]+audio+["-f", "s16le", "-"])
    info = json.loads(read(["ffprobe","-v","error","-show_entries",
                            "frame=media_type,pts_time,nb_samples","-of","json",out]))["frames"]
    times = [Fraction(f["pts_time"])*1000 for f in info if f["media_type"]=="video"]
    samples = 0
    jitter = []
    for f in info:
        if f["media_type"] == "audio":
            jitter.append(abs(Fraction(f["pts_time"])*1000-Fraction(samples*1000,44100)))
            samples += f["nb_samples"]
    print("frames samples max_audio_clock_error_ms",len(times),samples,float(max(jitter)))
    assert len(times)*2304 == len(frames) and samples*2 == len(pcm)
    for i in random.Random(42).sample(range(3),3):
        t = starts[i]
        start = time.perf_counter()
        first = read(ff+["-ss",str(t),"-i",path,"-frames:v","1"]+video)
        elapsed = round((time.perf_counter()-start)*1000,2)
        ref = read(ff+["-ss",str(t),"-t","2","-i",path]+video)
        sound = read(ff+["-ss",str(t),"-t","2","-i",voice]+audio+["-f","s16le","-"])
        assert first == ref[:2304] and len(ref) and len(sound)
        matches = [k for k in range(len(times)) if frames.startswith(ref,k*2304)]
        pos = pcm.find(sound)
        dv = times[matches[0]]-2000*i if len(matches)==1 else "NA"
        da = round(pos/88.2-2000*i,4) if pos>=0 and pos%2==0 and pcm.count(sound)==1 else "NA"
        print(name,t,len(ref)//2304,len(sound)//2,matches,pos,flush=True)
        writer.writerow([name,t,2000*i,elapsed,dv,da,*stats,out.stat().st_size])
    out.unlink()


with TemporaryDirectory(dir=".") as tmp, (e/"real.csv").open("w",newline="") as f:
    w = csv.writer(f)
    w.writerow("source seek_s edit_ms seek_ms dv_ms da_ms export_s peak_ws_bytes gpu_before_MiB gpu_max_MiB gpu_samples temp_bytes".split())
    test("vietsub",sys.argv[1],sys.argv[2],Path(tmp),w)
    test("long",sys.argv[3],sys.argv[3],Path(tmp),w)
