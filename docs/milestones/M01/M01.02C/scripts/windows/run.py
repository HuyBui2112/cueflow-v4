"""Run from M01.02C. Only loopback, two explicit media aliases, no directory serving."""
import csv
import json
import os
import re
import secrets
import subprocess as sp
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

here = Path(__file__).resolve().parent
out = here.parents[1] / "evidence/windows"
target = here.parents[5] / "target"
prefix = "/" + secrets.token_hex(20) + "/"
config = {"cues": {}, "sources": {}}
files = {}


def prepare(tmp):
    sample = tmp / "sample.mp4"
    # Number before select, flash white during each pulse.
    filters = (r"drawtext=fontfile='C\:/Windows/Fonts/arial.ttf':text='%{n}':"
               r"fontsize=110:x=20:y=20:fontcolor=white:box=1:boxcolor=black,"
               r"drawbox=x=0:y=0:w=iw:h=ih:c=white:t=fill:"
               r"enable='between(n,160,167)+between(n,400,407)+between(n,440,447)',"
               r"select=lt(mod(n\,4)\,2)")
    tone = ("aevalsrc=0.2*sin(2*PI*1000*t)*(between(t\\,3.2\\,3.36)+"
            "between(t\\,8\\,8.16)+between(t\\,8.8\\,8.96)):s=48000:d=12")
    sp.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=50:d=12",
            "-f", "lavfi", "-i", tone, "-vf", filters, "-fps_mode", "passthrough",
            "-c:v", "libx264", "-preset", "veryfast", "-g", "50", "-sc_threshold", "0",
            "-c:a", "aac", "-movflags", "+faststart", sample], check=True)
    files["vfr"] = sample
    if len(sys.argv) > 1:
        files["vietsub"] = Path(sys.argv[1]).resolve(strict=True)
    for name, path in files.items():
        info = json.loads(sp.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=width,height,codec_name,time_base,duration:packet=pts_time",
            "-of", "json", path]))
        pts = sorted(round(float(x["pts_time"])*1000, 5) for x in info["packets"])
        assert len(set(pts)) == len(pts)
        if name == "vfr":
            assert pts == list(map(int, (out.parents[2]/"M01.02B/evidence/source-pts.txt").read_text().split()))
        print(name, info["streams"], len(pts), flush=True)
        config["sources"][name] = pts
        (out/f"{name}-pts.txt").write_text(" ".join(map(str, pts)))
    for speed in ("1", "0.8", "1.25"):
        text = (out.parents[2]/f"M01.02B/evidence/join-{speed}.srt").read_text()
        def ms(x):
            return int(x[6:8])*1000+int(x[9:12])
        config["cues"][speed] = [[ms(a), ms(b), c] for a,b,c in
            re.findall(r"(\S+) --> (\S+)\n(\S+)", text)]
        assert len(config["cues"][speed]) == 3


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if not self.path.startswith(prefix):
            return self.send_error(404)
        key = self.path[len(prefix):]
        if key in files:
            size = files[key].stat().st_size
            span = self.headers.get("Range")
            start, end = 0, size-1
            if span:
                match = re.fullmatch(r"bytes=(\d+)-(\d*)", span)
                if not match:
                    return self.send_error(416)
                start = int(match[1])
                end = min(int(match[2] or end), end)
                if start > end:
                    return self.send_error(416)
            self.send_response(206 if span else 200)
            if span:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(end-start+1))
            self.end_headers()
            with files[key].open("rb") as f:
                f.seek(start)
                try:
                    while start <= end:
                        data = f.read(min(65536, end-start+1))
                        if not data:
                            break
                        self.wfile.write(data)
                        start += len(data)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass
            return
        types = {"": "text/html", "probe.js": "text/javascript", "pulse.js": "text/javascript",
                 "data": "application/json"}
        if key not in types:
            return self.send_error(404)
        data = json.dumps(config).encode() if key == "data" else (here/(key or "index.html")).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", types[key]+"; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != prefix+"result" or int(self.headers["Content-Length"]) > 5000000:
            return self.send_error(400)
        logs = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        for name in ("requests","frames","events","markers","lifecycle"):
            rows = logs.get(name, [])
            if rows:
                with (out/f"{name}.csv").open("w", newline="") as f:
                    w = csv.DictWriter(f, list(dict.fromkeys(k for r in rows for k in r)))
                    w.writeheader()
                    w.writerows(rows)
        self.send_response(204)
        self.end_headers()
        print(logs.get("status"), flush=True)
        if logs.get("done"):
            (tmp/"finished").touch()


with TemporaryDirectory(dir=target/"m0102c") as folder:
    tmp = Path(folder)
    prepare(tmp)
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=str(tmp/"profile"))
        p = sp.Popen([target/"debug/cueflow-preview-probe.exe",
                      f"http://127.0.0.1:{server.server_port}{prefix}"], cwd=tmp, env=env)
        try:
            p.wait(timeout=240)
        except sp.TimeoutExpired:
            p.terminate()
            p.wait()
            raise
        server.shutdown()
        assert (tmp/"finished").exists()

