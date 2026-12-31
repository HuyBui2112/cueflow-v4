"""Score locally; retain only identifiers, counts, timings and audit statuses."""
from collections import Counter
import csv
import json
import os
from pathlib import Path
import re
import statistics
import subprocess as sp
import sys
import unicodedata

from measure import out, table

srt_root = Path(os.environ["CF_SRT"])
limit = 90000


def norm(text):
    text = unicodedata.normalize("NFKC", text).casefold()
    return "".join(c for c in text if unicodedata.category(c)[0] in "LMN")


def ms(stamp):
    h,m,s,f = map(int, re.split("[:,.]",stamp))
    return ((h*60+m)*60+s)*1000+f


def parse(path, allow_zero=False):
    text = path.read_text(encoding="utf-8-sig").strip()
    rows = []
    for block in re.split(r"\n\s*\n",text):
        parts = block.strip().splitlines()
        assert len(parts)>=3 and parts[0].strip().isdigit()
        a,b = map(ms,parts[1].split("-->")[0:2])
        assert 0 <= a <= b and (allow_zero or a<b) and (not rows or a>=rows[-1][0])
        rows.append((a,b,norm("".join(parts[2:]))))
    return rows


def dist(a,b):
    row = list(range(len(b)+1))
    for i,x in enumerate(a,1):
        prev,row = row,[i]
        for j,y in enumerate(b,1):
            row.append(min(prev[j]+1,row[-1]+1,prev[j-1]+(x!=y)))
    return row[-1]


def overlap(a,b):
    return min(a[1],b[1])>max(a[0],b[0])


def edges(a,b):
    return [[j+1 for j,y in enumerate(b) if overlap(x,y)] for x in a]


def check_contract():
    repeated = [(10,60,"r"),(60,100,"r"),(140,180,"z")]
    refs = [(0,100,"r"),(100,120,"b")]
    assert edges(refs,repeated)==[[1,2],[]]
    assert edges(repeated,refs)==[[1],[1],[]]
    chunks = [(0,50),(50,100),(100,200)]
    assert [[i for i,x in enumerate(repeated,1) if a<=x[0]<b] for a,b in chunks]==[[1],[2],[3]]
    assert norm("Ａ，Ｂ。 ３")== "ab3" and dist("abc","ac")==1
    assert classify(1,"[]")=="engine_error"
    assert classify(0,"{")=="json_error"
    assert classify(0,"[]")=="empty_result"
    print("PASS synthetic repeated cues, crossing cut, source links, normalization, invalid JSON and exit")


def classify(code,payload):
    if code:
        return "engine_error"
    try:
        rows=json.loads(payload)
    except json.JSONDecodeError:
        return "json_error"
    if not isinstance(rows,list):
        return "schema_error"
    return "segments" if rows else "empty_result"


def read_csv(name):
    with (out/(name+".csv")).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def score(name,ref,hyp):
    end = min([a for a,b,_ in ref if a<limit<b] or [limit])
    if end < limit:
        # Split the clean reference gap so a 1 ms early next segment does not leak into scoring.
        end = (end + max(b for a,b,_ in ref if b<=end))//2
    # Whole cues owned by start; omit the reference crossing the source cut.
    a = [r for r in ref if r[0]<end]
    b = [r for r in hyp if r[0]<end and r[2] and r[0]<r[1]]
    left,right = edges(a,b),edges(b,a)
    audit,starts,ends = [],[],[]
    for i,(x,y,text) in enumerate(a,1):
        links = left[i-1]
        ds=de=edits=""
        if not links:
            status="missing"
        elif len(links)>1:
            status="split_or_complex"
        elif len(right[links[0]-1])>1:
            status="merged"
        else:
            u,v,pred = b[links[0]-1]
            ds,de = u-x,v-y
            starts.append(abs(ds))
            ends.append(abs(de))
            edits = dist(text,pred)
            status = "same" if edits==0 else "different"
        audit.append([i,x,y,len(text),len(links),ds,de,edits,status])
    table(name+"-review","ref_id start_ms end_ms chars overlaps start_delta_ms end_delta_ms edits status",audit)
    table(name+"-segments","id start_ms end_ms chars overlaps status",
          [[j+1,u,v,len(t),len(right[j]),"extra" if not right[j] else "linked"] for j,(u,v,t) in enumerate(b)])
    # Each connected time component contributes one edit distance, including unpaired cues.
    seen = set()
    errors=0
    for node in [(k,i) for k,ls in enumerate((a,b)) for i in range(len(ls))]:
        if node in seen:
            continue
        stack = [node]
        members = [[],[]]
        while stack:
            k,i = stack.pop()
            if (k,i) in seen:
                continue
            seen.add((k,i))
            members[k].append(i)
            stack.extend((1-k,j-1) for j in (left,right)[k][i])
        errors+=dist(*["".join(ls[i][2] for i in sorted(group)) for ls,group in zip((a,b),members)])
    text_a = "".join(x[2] for x in a)
    text_b = "".join(x[2] for x in hyp if x[0]<end)
    mae=lambda seq:round(statistics.mean(seq),2) if seq else ""
    result = [name,end,len(a),len(b),len(text_a),errors,round(errors/len(text_a),5),
              dist(text_a,text_b),left.count([]),right.count([]),sum(len(x)>1 for x in left),
              sum(len(x)>1 for x in right),len(starts),mae(starts),mae(ends)]
    print(result)
    return result


def analyze_ocr(name,frames,luma):
    records=[]
    segments=[]
    log = Path(name+".log").read_text(encoding="utf-8",errors="replace")
    durations = [float(v) for v in re.findall(r"Processed item \d+ in ([\d.]+) ms",log)]
    assert len(durations)==len(frames)
    for i,t in enumerate(frames):
        data = json.loads(Path(name,f"{i+1:04d}_res.json").read_text(encoding="utf-8"))
        assert data["text_det_params"]["limit_side_len"]==int(name[3:])
        assert len(data["rec_boxes"])==len(data["rec_texts"])==len(data["rec_scores"])
        items = sorted((box[0],norm(text),score) for box,text,score in
                       zip(data["rec_boxes"], data["rec_texts"],data["rec_scores"])
                       if (box[1]+box[3])/2>=144)
        found = sum(sum(pt[1] for pt in poly)/len(poly)>=144 for poly in data["dt_polys"])
        text = "".join(x[1] for x in items)
        status="text" if text else "no_box" if not found else "empty_rec"
        u = frames[i+1] if i+1<len(frames) else limit
        if text:
            if segments and segments[-1][2]==text and segments[-1][1]==t:
                segments[-1]=(segments[-1][0],u,text)
            else:
                segments.append((t,u,text))
        records.append([i+1,t,luma[i],len(data["dt_polys"]),found,len(text),
                        round(min((x[2] for x in items),default=0),4),status])
    table(name+"-observations","id pts_ms roi_y_mean all_boxes band_boxes chars min_score status",records)
    processing=sum(durations)/1000
    wall=float(read_csv(name+"-resources")[0]["wall_s"])
    # First result includes import, model init, first inference and initial I/O.
    first = min(p.stat().st_ctime for p in Path(name).glob("*_res.json"))
    first -= Path(name+".log").stat().st_ctime
    print(name,Counter(r[-1] for r in records),round(processing,3),round(processing/90,4))
    return segments,records,[name,len(durations),round(processing,4),round(processing/90,5),round(wall-processing,4),round(first,4),round(first-durations[0]/1000,4)]


def main():
    check_contract()
    a,b = [parse(srt_root/f"01-{track}.srt") for track in ("ocr","asr")]
    assert len(a)==116 and len(b)==60
    refs = [[r for r in ls if r[0]<limit] for ls in (a,b)]
    frames = [float(row["time_ms"]) for row in read_csv("frames")]
    review=[]
    for k,ls in enumerate(refs):
        links = edges(ls,refs[1-k])
        for i,(x,y,txt) in enumerate(ls):
            count = sum(x<=t<y for t in frames)
            review.append([("O","A")[k]+str(i+1),x,y,len(txt),len(links[i]),count,
                           "boundary" if y>limit else "unpaired" if not links[i] else
                           "short" if y-x<1000 else "multiple" if len(links[i])>1 else "paired"])
    table("references","id start_ms end_ms chars cross_links sample_hits status",review)
    print("SRT",len(a),len(b),list(map(len,refs)),Counter(r[-1] for r in review))
    if "--refs" in sys.argv:
        return
    # Use the same read-only PNGs for luma ranking, no input media published.
    luma = list(sp.check_output(["ffmpeg","-v","error","-i","roi/%04d.png",
                                "-vf","scale=1:1,format=gray","-f","rawvideo","-"]))
    assert len(luma)==len(frames)
    rows,perf=[],[]
    for name in ("ocr960","ocr1280"):
        seg,obs,speed = analyze_ocr(name,frames,luma)
        perf.append(speed)
        rows.append(score(name,a,seg))
        audit=[]
        for i,(x,y,text) in enumerate(refs[0],1):
            sample=[r for r in obs if x<=r[1]<y]
            boxes=sum(r[4]>0 for r in sample)
            read=sum(r[5]>0 for r in sample)
            exact=any(overlap((x,y),z) and z[2]==text and any(z[0]<=r[1]<z[1] for r in sample) for z in seg)
            status=("cut" if y>limit else "not_sampled" if not sample else "no_box" if not boxes
                    else "empty_rec" if not read else "exact_seen" if exact else "different")
            # An oracle window isolates recognition from instability in grouping.
            mid=edits=""
            if sample and y<=limit:
                mid=min(sample,key=lambda r:abs(2*r[1]-x-y))[1]
                pred=next((s for u,v,s in seg if u<=mid<v),"")
                edits=dist(text,pred)
            audit.append([i,x,y,len(sample),boxes,read,max([r[2] for r in sample],default=""),
                          mid,len(text),edits,status])
        table(name+"-coverage","id start_ms end_ms n_samples n_detect n_text max_y mid_ms chars mid_edits status",audit)
        covered=[r for r in audit if r[-2]!=""]
        print(name,"midpoint",len(covered),sum(r[-2]==0 for r in covered),
              sum(r[-2] for r in covered),sum(r[-3] for r in covered))
        print(name,Counter(r[-1] for r in audit))
    table("ocr-times","id count item_sum_s rtf residual_wall_s first_json_s startup_est_s",perf)
    if len(sys.argv)>1:
        prediction=parse(Path(sys.argv[1]),allow_zero=True)
        table("asr-raw-status","id start_ms end_ms chars status",[
            [i,x,y,len(t),"zero_duration" if x==y else "empty" if not t else "valid"]
            for i,(x,y,t) in enumerate(prediction,1)])
        rows.append(score("asr",b,prediction))
    table("quality","id end_ms reference predicted chars edits cer global_edits missing extra split_candidates merge_candidates pairs start_mae_ms end_mae_ms",rows)


if __name__ == "__main__":
    main()
