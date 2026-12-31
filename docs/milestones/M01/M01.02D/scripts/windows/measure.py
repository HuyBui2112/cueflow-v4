"""Windows only. Keep raw process output in a private scratch directory."""
import csv
import ctypes as ct
import os
import subprocess as sp
import time
from pathlib import Path

if not __debug__:
    raise RuntimeError("Run without -O")
out = Path(os.environ.get("CF_RESULTS", Path(__file__).resolve().parents[2]/"evidence/windows")).resolve()
tmp = Path(os.environ["CF_TEMP"]).resolve()
assert tmp.drive.upper() == "E:" and tmp.is_dir()
assert Path(__file__).resolve().parents[5] not in tmp.parents
out.mkdir(parents=True,exist_ok=True)
se = Path(os.environ["APPDATA"])/"Subtitle Edit"
os.chdir(tmp)
for key in ("TEMP", "TMP", "XDG_CACHE_HOME", "NUMBA_CACHE_DIR", "HF_MODULES_CACHE", "TORCH_HOME"):
    os.environ[key] = str(tmp)
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1",
                  PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK="True", PYTHONDONTWRITEBYTECODE="1",
                  PYTHONUNBUFFERED="1", PYTHONUTF8="1")


def table(name, columns, records):
    with (out/(name+".csv")).open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(columns.split())
        w.writerows(records)


def run(name, args):
    # nvidia-smi loop runs independently. The interval is requested, not a hardware guarantee.
    gpu = ["nvidia-smi","--query-gpu=memory.used","--format=csv,noheader,nounits"]
    base = int(sp.check_output(gpu).splitlines()[0])
    kernel = ct.WinDLL("kernel32")
    kernel.OpenProcess.restype = ct.c_void_p
    with open(name+".gpu","wb") as g, open(name+".log","wb") as log:
        monitor = sp.Popen(gpu+["-lms","200"],stdout=g)
        start = time.perf_counter()
        try:
            with sp.Popen(args, stdout=log, stderr=sp.STDOUT) as p:
                handle = ct.c_void_p(kernel.OpenProcess(0x410, False, p.pid))
                assert handle
                try:
                    try:
                        code = p.wait(timeout=1200)
                    except sp.TimeoutExpired:
                        p.terminate()
                        p.wait()
                        raise
                    duration = time.perf_counter()-start
                    counters = (ct.c_size_t*9)()
                    assert ct.WinDLL("psapi").GetProcessMemoryInfo(handle,counters,ct.sizeof(counters))
                finally:
                    kernel.CloseHandle(handle)
        finally:
            monitor.terminate()
            monitor.wait()
    vals = [int(s) for s in Path(name+".gpu").read_text().splitlines() if s.isdigit()]
    table(name+"-resources","id exit wall_s peak_ws_bytes baseline_MiB sampled_peak_MiB period_ms samples",
          [[name,code,round(duration,4),counters[1],base,max(vals,default=""),200,len(vals)]])
    print(name,code,round(duration,2),counters[1],len(vals),flush=True)
    return code

