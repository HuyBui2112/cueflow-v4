"""Two clean worker processes, one checkpoint. Use a bundled preset only."""
import os
import sqlite3
import sys
import time
from pathlib import Path

from measure import run, table

home = Path(os.environ["CF_VOICE"]).resolve()
lines = [
    ("Đi thôi.", 1200),
    ("Hôm nay chúng ta đi đâu?", 1600),
    ("Tôi vẫn còn nhớ con đường dẫn về ngôi làng ấy.", 1200),
    ("Cẩn thận!", 900),
    ("Ngày mai gặp lại nhé.", 2400),
]


def worker(phase):
    # Disable socket connections before importing inference libraries.
    def guard(event, args):
        if event in ("socket.connect", "socket.getaddrinfo", "socket.sendto"):
            raise PermissionError("local only")
        if event == "open" and isinstance(args[0], str) and args[2] & (os.O_WRONLY | os.O_RDWR | os.O_CREAT):
            if Path(args[0]).absolute().is_relative_to(home):
                raise PermissionError("read-only engine")

    sys.addaudithook(guard)
    os.environ["HF_HOME"] = str(home / "hf")
    db = sqlite3.connect("tts.sqlite")
    db.execute("""CREATE TABLE IF NOT EXISTS cues
        (id INTEGER PRIMARY KEY, phase INTEGER, budget INTEGER, samples INTEGER,
         hz INTEGER, generated_ms REAL, overflow_ms REAL, process_s REAL, status TEXT)""")
    count = db.execute("SELECT count(*) FROM cues").fetchone()[0]
    assert count == (0 if phase == 1 else 2)
    start = time.perf_counter()
    import numpy as np
    import soundfile as sf
    from vieneu import Vieneu

    np.random.seed(44 + phase)
    engine = Vieneu(mode="v3turbo", device="cpu", backend="onnx", threads=4)
    preset = engine.get_preset_voice()
    assert engine.backend == "onnx"
    load = time.perf_counter() - start
    for i, (line, budget) in enumerate(lines, 1):
        if db.execute("SELECT 1 FROM cues WHERE id=?", (i,)).fetchone():
            continue
        begin = time.perf_counter()
        samples = engine.infer(line, voice=preset, temperature=0.52, top_k=14, top_p=0.90)
        elapsed = time.perf_counter() - begin
        assert np.isfinite(samples).all()
        path = Path(f"v{i}.wav")
        sf.write(path, samples, engine.sample_rate, subtype="PCM_16")
        decoded, hz = sf.read(path)
        assert len(decoded) == len(samples) and np.max(np.abs(decoded)) > 0.001
        ms = 1000 * len(decoded) / hz
        with db:
            db.execute("INSERT INTO cues VALUES(?,?,?,?,?,?,?,?,?)",
                       (i, phase, budget, len(decoded), hz, round(ms, 3),
                        round(max(0, ms-budget), 3), round(elapsed, 5),
                        "FAIL" if ms > budget else "PASS"))
        if phase == 1 and i == 2:
            break
    import ctypes as ct
    counters = (ct.c_size_t * 9)()
    assert ct.WinDLL("psapi").GetProcessMemoryInfo(ct.c_void_p(-1), counters, ct.sizeof(counters))
    table(f"tts{phase}-startup", "phase load_s peak_ws_bytes restored completed",
          [[phase, round(load, 4), counters[1], count, db.execute("SELECT count(*) FROM cues").fetchone()[0]]])
    db.close()


def main():
    assert not Path("tts.sqlite").exists(), "Use a fresh scratch folder"
    for phase in (1, 2):
        if run(f"tts{phase}", [home/"venv/Scripts/python.exe", "-B", Path(__file__).resolve(), str(phase)]):
            raise RuntimeError(f"TTS phase {phase} failed")
        if phase == 1:
            before = [p.stat().st_mtime_ns for p in (Path("v1.wav"), Path("v2.wav"))]
    assert before == [p.stat().st_mtime_ns for p in (Path("v1.wav"), Path("v2.wav"))]
    with sqlite3.connect("tts.sqlite") as db:
        rows = db.execute("SELECT * FROM cues ORDER BY id").fetchall()
        assert [r[0] for r in rows] == [1, 2, 3, 4, 5]
        table("tts", "id phase budget_ms samples hz generated_ms overflow_ms process_s fits", rows)
        print("TTS 2 + 3, unique 5, reused 2", flush=True)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        worker(int(sys.argv[1]))
    else:
        main()
