"""Synthetic Chinese subtitle strips only. Font path and optional TTC index via CLI."""
from pathlib import Path
import csv, sys, time, importlib.metadata as md
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from rapidocr_onnxruntime import RapidOCR

def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        prev,row=row,[i]
        for j,y in enumerate(b,1):
            row.append(min(prev[j]+1,row[-1]+1,prev[j-1]+(x!=y)))
    return row[-1]

def main():
    font=sys.argv[1]
    index=int(sys.argv[2]) if len(sys.argv)>2 else 0
    lines=['今天我们去哪里','你听见了吗','第三十二集','我们明天再见','别再往前走了','这里没有人','时间已经不多了','不要相信他的故事']
    default = "--default" in sys.argv[3:]
    options = {} if default else {"det_limit_side_len":128}
    ocr=RapidOCR(**options,intra_op_num_threads=2, inter_op_num_threads=1)
    print([md.version(k) for k in ('rapidocr_onnxruntime','onnxruntime','Pillow','numpy')])
    print(Path(font).name,index,ImageFont.truetype(font,24,index=index).getname())
    out=Path('output' if default else 'output128')
    out.mkdir(exist_ok=True)
    with (out/'ocr.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.writer(f)
        w.writerow('case id expected observed edits chars ms'.split())
        for group,size,bg,ink,stroke in [('normal',38,35,255,2),('bright',38,215,253,0),
                                       ('small',18,95,247,1),('yellow',32,155,208,2),('partial',28,60,255,1),('tiny',11,160,190,0)]:
            if default and group in ("tiny","partial"): continue
            face=ImageFont.truetype(font,size,index=index)
            errors=total=exact=0
            for i,line in enumerate(lines):
                canvas=Image.new('RGB',(640,96),(bg,)*3)
                color=(255,215,30) if group=='yellow' else (ink,)*3
                ImageDraw.Draw(canvas).text((320,44),line,font=face,anchor='mm',fill=color,
                                              stroke_width=stroke,stroke_fill=(0,0,0))
                if group=='partial': ImageDraw.Draw(canvas).rectangle((304,15,335,73),fill=(60,60,60))
                pix=np.asarray(canvas)[:,:,::-1].copy()
                t=time.perf_counter()
                result,_=ocr(pix,use_cls=False)
                elapsed=(time.perf_counter()-t)*1000
                actual=''.join(v[1] for v in result or [])
                edits=distance(line,actual)
                errors+=edits
                total+=len(line)
                exact+=int(edits==0)
                w.writerow([group,i+1,line,actual,edits,len(line),round(elapsed,2)])
            print(group,exact,len(lines),errors,total)
if __name__=='__main__':main()
