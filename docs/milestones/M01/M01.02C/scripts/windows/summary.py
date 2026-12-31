import csv
import math
import statistics
from pathlib import Path

out = Path(__file__).resolve().parents[2] / "evidence/windows"


def read(name):
    with (out / (name + ".csv")).open(newline="") as f:
        return list(csv.DictReader(f))


def pct(xs):
    if not xs:
        return ["", ""]
    return [round(statistics.median(xs), 3), round(sorted(xs)[math.ceil(.95*len(xs))-1], 3)]


requests = read("requests")
frames = read("frames")
with (out/"summary.csv").open("w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow("source phase n match same same_silent timeout wrong superseded stale wrong_frames p50_ms p95_ms".split())
    for source in ("vfr","vietsub"):
        for phase in ("warm","even","random","drag","release","same","boundary","preroll"):
            group = [r for r in requests if r["source"] == source and r["phase"] == phase]
            if not group:
                continue
            def count(status):
                return sum(r["status"] == status for r in group)
            lat = [float(r["latency"]) for r in group if r["status"] == "match"]
            writer.writerow([source,phase,len(group),len(lat),sum(r["same"]=="True" for r in group),
                             count("same-no-callback"),count("timeout"),count("wrong"),count("superseded"),
                             sum(int(r["stale"]) for r in group),sum(int(r["wrongFrames"]) for r in group),*pct(lat)])
            if phase == "drag":
                print(source,"interval P50/P95",pct([float(b["request"])-float(a["request"])
                       for a,b in zip(group,group[1:]) if b["trial"]==a["trial"]]))
print((out/"summary.csv").read_text())
markers = read("markers")
for speed in ["1","0.8","1.25"]:
    rows = [r for r in markers if r["speed"] == speed]
    print(speed,len(rows))
    for field in ("videoDelta","audioDelta","cueDelta","av","lastLeftToPulse"):
        nums = [float(r[field]) for r in rows if r.get(field)]
        if nums:
            print(field,len(nums),round(min(nums),2),round(max(nums),2))
    print("dropped", [r["dropped"] for r in rows if r["text"]=="M2"])
with (out/"joins.csv").open("w",newline="") as f:
    writer=csv.writer(f)
    writer.writerow("play last_left_pts first_right_pts gap_ms past_out_callbacks dropped".split())
    for marker in markers:
        if marker["text"]!="M2":
            continue
        batch=[r for r in frames if r["play"]==marker["name"]]
        left=[r for r in batch if float(r["actual"])<7973-80]
        right=[r for r in batch if float(r["actual"])>=7973-80]
        if left and right:
            writer.writerow([marker["name"],left[-1]["actual"],right[0]["actual"],
                             round(float(right[0]["presented"])-float(left[-1]["presented"]),3),
                             sum(float(r["actual"])>=4013 for r in left),marker["dropped"]])
print((out/"joins.csv").read_text())

