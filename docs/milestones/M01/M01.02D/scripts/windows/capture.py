from measure import se, run, table
from pathlib import Path
from fractions import Fraction
import os
import subprocess as sp
import re
import sys

source = Path(os.environ["CF_MEDIA"])
if "prepare" in sys.argv:
    Path("roi").mkdir()
    trace = sp.check_output(["ffmpeg","-hide_banner","-nostats","-i",source/"reference.mp4",
        "-an","-vf",r"trim=end=90,select=isnan(prev_selected_t)+gte(t-prev_selected_t\,0.4999),crop=1280:288:0:432,showinfo",
        "-fps_mode","passthrough","roi/%04d.png"],stderr=sp.STDOUT).decode(errors="replace")
    num,den = re.search(r"config in time_base:\s*(\d+)/(\d+)",trace).groups()
    pts = re.findall(r" n:\s*\d+ pts:\s*(\d+) pts_time:",trace)
    assert len(pts)==len(list(Path("roi").glob("*.png"))) and len(pts)>150
    table("frames","id pts tb_num tb_den time_ms",
          [(i,p,num,den,float(Fraction(int(p)*int(num)*1000,int(den)))) for i,p in enumerate(pts,1)])
    sp.run(["ffmpeg","-v","error","-i",source/"audio-voice.wav","-t","90","-ac","1",
            "-ar","16000","-c:a","pcm_s16le","speech.wav"],check=True)

for size in [960,1280]:
    name = f"ocr{size}"
    if name not in sys.argv:
        continue
    models = Path.home()/".paddlex/official_models"
    args = [se/"OCR/PaddleOCR3-7/paddleocr.exe","ocr","-i","roi","--save_path",name,
            "--use_doc_orientation_classify","False","--use_doc_unwarping","False",
            "--use_textline_orientation","False","--device","cpu","--cpu_threads","4","--enable_mkldnn","False",
            "--text_det_limit_side_len",str(size),"--text_det_limit_type","max"]
    for kind, task in [("det","detection"),("rec","recognition")]:
        model = "PP-OCRv6_medium_"+kind
        assert (models/model/"inference.pdiparams").is_file()
        args += [f"--text_{task}_model_name",model,f"--text_{task}_model_dir",models/model]
    if run(name,args):
        raise RuntimeError(name+" failed")

def transcribe(name, stem):
    q = se/"Qwen3ASR"
    return run(name,[q/"qwen3-asr-cli.exe","-m",q/"models/qwen3-asr-0.6b-q8_0.gguf",
            "-f",stem+".wav","-l","zh","-t","4","--beam-size","1","--transcribe-align",
            "--aligner-model",q/"models/qwen3-forced-aligner-0.6b-q4_k_m.gguf",
            "--output-srt","-o",stem+".srt"])


if "qwen" in sys.argv:
    if transcribe("qwen","speech"):
        raise RuntimeError("Qwen failed")

if "silence" in sys.argv:
    import wave
    with wave.open("silence.wav","wb") as f:
        f.setparams((1,2,16000,0,"NONE",""))
        f.writeframes(bytes(64000))
    code=transcribe("quiet","silence")
    result=Path("silence.srt")
    status="engine_error" if code else "missing_output" if not result.exists() else (
        "nonempty" if result.read_text(encoding="utf-8-sig").strip() else "empty")
    table("silence","id samples hz exit status",[[1,32000,16000,code,status]])


