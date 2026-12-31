"""Run from M01.02B. Only generated media live inside the temporary directory."""
import csv
import json
import math
import os
import runpy
import subprocess
import wave
import sys
from array import array
from fractions import Fraction as F
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path.cwd()
e = root / "evidence"
base = runpy.run_path("../M01.02A/test.py")
edges = base["edges"]
speeds = ["0.8", "1", "1.25"]


def run(*args, input=None):
    print(*args, flush=True)
    return subprocess.run(list(map(str, args)), input=input, stdout=subprocess.PIPE,
                          check=True).stdout


def ff(*args):
    return run("ffmpeg", "-v", "error", "-nostdin", "-y", *args)


def pts(path):
    data = json.loads(run("ffprobe", "-v", "error", "-select_streams", "v",
                          "-show_entries", "stream=time_base:frame=pts", "-of", "json", path))
    tick = F(data["streams"][0]["time_base"]) * 1000
    return [x["pts"] * tick for x in data["frames"]]


def generate():
    # Keep alternating gaps of 20 and 60 ms. Preserve the original presentation times.
    ff("-i", "v.mkv", "-vf", r"fps=50,select=lt(mod(n\,4)\,2)",
       "-fps_mode", "passthrough", "-c:v", "ffv1", "variable.mkv")
    times = pts("variable.mkv")
    assert set(b-a for a, b in zip(times, times[1:])) == {20, 60}
    gray = ff("-i", "variable.mkv", "-vf", "scale=1:1,format=gray",
              "-fps_mode", "passthrough", "-enc_time_base:v", "1/1000", "-f", "rawvideo", "-")
    markers = [int(times[i]) for i in edges([v > 128 for v in gray])]
    assert markers == [3200, 8000, 8800]
    (e/"source-pts.txt").write_text(" ".join(map(str, times)))
    for rate in (44100, 48000):
        pcm = array("h", [0]) * (12*rate)
        for m in markers:
            for j in range(rate//5):
                pcm[m*rate//1000+j] = round(16000*math.sin(2*math.pi*1000*j/rate))
        with wave.open(f"{rate}.wav", "wb") as out:
            out.setparams((1, 2, rate, 0, "NONE", ""))
            out.writeframes(pcm.tobytes())
    return markers


def render(engine, speed, keep, clips, rate):
    if engine == "FF":
        graph = ""
        audio = f"atempo={speed}" if keep else f"asetrate={int(rate*F(speed))},aresample={rate}"
        for i, c in enumerate(clips):
            span = f"start={c['in']/1000}:end={c['end']/1000}"
            graph += (f"[0:v]trim={span},settb=AVTB,setpts=(PTS-{c['in']*1000})/{speed}[v{i}];"
                      f"[1:a]atrim={span},asetpts=PTS-STARTPTS,{audio}[a{i}];")
        ff("-i", clips[0]["video"], "-i", clips[0]["audio"], "-filter_complex",
           graph+"[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]",
           "-fps_mode", "passthrough", "-enc_time_base:v", "1/1000",
           "-c:v", "ffv1", "-c:a", "pcm_s16le", "out.mkv")
    else:
        xml = "<mlt>"
        for key in ("video", "audio"):
            xml += (f'<producer id="{key}"><property name="mlt_service">timewarp</property>'
                    f'<property name="resource">{speed}:{clips[0][key]}</property>'
                    f'<property name="warp_pitch">{int(keep)}</property></producer>'
                    f'<playlist id="{key}list">')
            for c in clips:
                start, end = [round(F(c[k], 40)/F(speed)) for k in ("in", "end")]
                xml += f'<entry producer="{key}" in="{start}" out="{end-1}"/>'
            xml += "</playlist>"
        Path("edit.mlt").write_text(xml+'<tractor><multitrack><track producer="videolist"/>'
                                   '<track producer="audiolist" hide="video"/></multitrack></tractor></mlt>')
        run("melt", "-silent", "-profile", Path("profile").absolute(), "edit.mlt",
            "-consumer", "avformat:out.mkv", "vcodec=ffv1", "acodec=pcm_s16le",
            f"ar={rate}", "real_time=-1")


def measure():
    times = pts("out.mkv")
    assert all(x < y for x,y in zip(times,times[1:]))
    data = json.loads(run("ffprobe", "-v", "error", "-select_streams", "a",
                          "-show_entries", "stream=sample_rate:frame=pts_time,nb_samples",
                          "-of", "json", "out.mkv"))
    samples = 0
    rate = int(data["streams"][0]["sample_rate"])
    errors = []
    for frame in data["frames"]:
        errors.append(abs(F(frame["pts_time"])*1000-F(samples*1000,rate)))
        samples += int(frame["nb_samples"])
    print("audio clock max ms", float(max(errors)), "rate", rate)
    gray = ff("-i", "out.mkv", "-vf", "scale=1:1,format=gray",
              "-fps_mode", "passthrough", "-enc_time_base:v", "1/1000", "-f", "rawvideo", "-")
    assert len(times) == len(gray)
    video = [times[i] for i in edges([v > 128 for v in gray])]
    pcm = array("h", ff("-i", "out.mkv", "-ac", 1, "-ar", 48000, "-f", "s16le", "-"))
    audio = edges([max(map(abs, pcm[i:i+48])) > 3000 for i in range(0, len(pcm), 48)])
    print("raw", audio)
    return video, [a for i,a in enumerate(audio) if not i or a-audio[i-1] > 300], pcm


def validate():
    # Repeat A, changing only the MLT output suffix (including probe and stat).
    dest = e/"nut"
    dest.mkdir(exist_ok=True)
    g = base["test"].__globals__

    g["Path"] = lambda p: Path(str(p).replace(".mkv", ".nut") if str(p).startswith("MLT") else p)
    g["run"] = lambda *args, **kw: run(*[str(x).replace(".mkv", ".nut")
        if "MLT" in str(x) else x for x in args], **kw)
    try:
        base["test"](dest)
    except (AssertionError, subprocess.CalledProcessError) as err:
        print("NUT FAIL", repr(err))
    markers = generate()
    with (e/"matrix.csv").open("w", newline="") as file:
        w = csv.writer(file)
        count = 0
        w.writerow("engine rate speed keep marker exact_ms srt_ms video_ms audio_ms dv_ms da_ms av_ms hz audio_length_ms".split())
        for rate in (44100, 48000):
            doc = [dict(video="variable.mkv", audio=f"{rate}.wav", **{"in": x, "end": x+4000})
                   for x in (13, 7973)]
            path = e/f"clips-{rate}.json"
            path.write_text(json.dumps(doc, indent=2))
            clips = json.loads(path.read_text())
            assert clips == doc and all(Path(c[k]).exists() for c in clips for k in ("video","audio"))
            for speed in speeds:
                expected = [F(t-clips[i]["in"]+4000*i)/F(speed) for i,t in zip([0,1,1],markers)]
                stamp = base["stamp"]
                srt = e/f"join-{speed}.srt"
                srt.write_text("".join(f"{i}\n{stamp(round(t))} --> {stamp(round(t)+160)}\nM{i}\n\n"
                                       for i,t in enumerate(expected,1)))
                starts = [int(line[6:8])*1000+int(line[9:12])
                          for line in srt.read_text().splitlines() if "-->" in line]
                assert starts == list(map(round, expected))
                for engine in ("FF", "MLT"):
                    for keep in (0, 1):
                        print(engine, rate, speed, keep, file=sys.stderr, flush=True)
                        Path("out.mkv").unlink(missing_ok=True)
                        render(engine, speed, keep, clips, rate)
                        video, audio, pcm = measure()
                        print("edges", video, audio, flush=True)
                        if len(video) != 3 or len(audio) != 3:
                            print("FAIL count", engine, rate, speed, keep)
                            continue
                        for i,(t,v,a) in enumerate(zip(expected,video,audio),1):
                            tone = pcm[(a+25)*48:(a+125)*48]
                            hz = 10*sum(x <= 0 < y for x,y in zip(tone,tone[1:]))
                            count += 1
                            w.writerow([engine,rate,speed,keep,i,t,round(t),v,a,v-round(t),
                                        a-round(t),a-v,hz,round(len(pcm)/48,3)])
        assert count == 72


with TemporaryDirectory(dir=root) as tmp:
    os.chdir(tmp)
    try:
        validate()
    finally:
        os.chdir(root)
