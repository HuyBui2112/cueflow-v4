"""Offline test double for duration accounting. No audio is persisted."""
import ctypes as c, csv, importlib.metadata as md
from pathlib import Path
import espeakng_loader as pkg

def main():
    lib=pkg.load_library()
    rate=lib.espeak_Initialize(2,0,str(Path(pkg.get_data_path()).parent).encode(),0)
    if rate<=0 or lib.espeak_SetVoiceByName(b'vi')!=0: raise RuntimeError('vi unavailable')
    print('espeakng-loader',md.version('espeakng-loader'),'Hz',rate)
    lengths=[]
    @c.CFUNCTYPE(c.c_int,c.POINTER(c.c_short),c.c_int,c.c_void_p)
    def collect(samples,n,events):
        if samples and n>0:lengths.append(n)
        return 0
    lib.espeak_SetSynthCallback(collect)
    lib.espeak_Synth.argtypes=[c.c_char_p,c.c_size_t,c.c_uint,c.c_int,c.c_uint,c.c_uint,c.c_void_p,c.c_void_p]
    out=Path('output')
    out.mkdir(exist_ok=True)
    lines=[('Đi thôi.',1200),('Hôm nay chúng ta đi đâu?',1600),
           ('Tôi vẫn còn nhớ con đường dẫn về ngôi làng ấy.',1200),
           ('Cẩn thận!',900),('Ngày mai gặp lại nhé.',2400)]
    with (out/'voice.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.writer(f)
        w.writerow('id text budget_ms samples hz generated_ms overflow_ms'.split())
        for i,(s,budget) in enumerate(lines,1):
            lengths.clear()
            buf=s.encode('utf-8')
            if lib.espeak_Synth(buf,len(buf)+1,0,1,0,1,None,None) or not lengths:
                raise RuntimeError('synthesis failed')
            ms=round(sum(lengths)*1000/rate,2)
            overflow=round(max(0,ms-budget),2)
            w.writerow([i,s,budget,sum(lengths),rate,ms,overflow])
            print(i,budget,ms,overflow)
    lib.espeak_Terminate()
if __name__=='__main__':main()
