from pathlib import Path
import subprocess as sp,sys, wave,math,json,csv,os
from array import array
from itertools import groupby
from fractions import Fraction
from tempfile import TemporaryDirectory
def run(*a,input=None):
 return sp.run([str(v) for v in a],input=input,stdout=sp.PIPE,check=True).stdout
def ff(*a,**kw):return run('ffmpeg','-nostdin','-loglevel','error','-y',*a,**kw)
def edges(seq):
 return [i for i,x in enumerate(seq) if x and (i==0 or not seq[i-1])]
def stamp(ms):
 return '00:00:%02d,%03d'%divmod(ms,1000)
def test(out):
 Path('profile').write_text('description=CF25\nframe_rate_num=25\nframe_rate_den=1\nwidth=320\nheight=180\nprogressive=1\nsample_aspect_num=1\nsample_aspect_den=1\ndisplay_aspect_num=16\ndisplay_aspect_den=9\ncolorspace=709\n')
 starts=[80,200,220]
 frames=b''.join(bytes([235 if any(t<=i<t+4 for t in starts) else 16])*57600 for i in range(300))
 ff('-f','rawvideo','-s','320x180','-pixel_format','gray','-framerate',25,'-i','pipe:0','-pix_fmt','yuv420p','-c:v','ffv1','v.mkv',input=frames)
 pcm=array('h',[0])*576000
 for t in starts:
  for i in range(7680):pcm[t*1920+i]=12000 if i%48<24 else -12000
 if sys.byteorder=='big':pcm.byteswap()
 with wave.open('a.wav','wb') as f:
  f.setparams((1,2,48000,0,'NONE',''));f.writeframes(pcm.tobytes())
 rows=[]
 for speed in ['0.8','1','1.25']:
  s=Fraction(speed)
  points=[3200/s,4000/s,4800/s]
  assert all(t.denominator==1 for t in points)
  points=list(map(int,points))
  (out/(speed+'.srt')).write_text(''.join(f'{i+1}\n{stamp(t)} --> {stamp(t+160)}\nMarker {i+1}\n\n' for i,t in enumerate(points)))
  for engine in ['FFmpeg','MLT']:
   target=engine+speed+'.mkv'
   if engine=='FFmpeg':
    graph=''.join(f'[0:v]trim=start={x}:end={x+4},settb=1/1000000,setpts=(PTS-STARTPTS)/{speed},fps=25[v{i}];[1:a]atrim=start={x}:end={x+4},asetpts=PTS-STARTPTS,asetrate={int(s*48000)},aresample=48000[a{i}];' for i,x in enumerate([0,8]))
    ff('-i','v.mkv','-i','a.wav','-filter_complex',graph+'[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]','-map','[v]','-map','[a]','-c:v','ffv1','-c:a','pcm_s16le',target)
   else:
    xml='<mlt>'
    for key,file in [('v','v.mkv'),('a','a.wav')]:
     xml+=f'<producer id="{key}"><property name="mlt_service">timewarp</property><property name="resource">{speed}:{file}</property></producer><playlist id="{key}list">'
     for start in (0,200):
      xml+=f'<entry producer="{key}" in="{int(start/s)}" out="{int((start+100)/s)-1}"/>'
     xml+='</playlist>'
    xml+='<tractor><multitrack><track producer="vlist"/><track producer="alist" hide="video"/></multitrack></tractor></mlt>'
    Path('timeline.mlt').write_text(xml)
    run('melt','-silent','-profile',Path('profile').absolute(),'timeline.mlt','-consumer','avformat:'+target,'vcodec=ffv1','acodec=pcm_s16le','ar=48000','real_time=-1')
   video=ff('-i',target,'-an','-vf','scale=1:1,format=gray','-fps_mode','passthrough','-f','rawvideo','-')
   audio=array('h');audio.frombytes(ff('-i',target,'-vn','-ac',1,'-ar',48000,'-f','s16le','-'))
   if sys.byteorder=='big':audio.byteswap()
   ve=[t*40 for t in edges([x>128 for x in video])]
   ae=edges([max(map(abs,audio[i:i+48]))>3000 for i in range(0,len(audio),48)])
   meta=json.loads(run('ffprobe','-loglevel','error','-show_streams','-of','json',target))['streams']
   print(engine,speed,points,ve,ae,len(video)*40,len(audio)/48,[x.get('start_time') for x in meta],flush=True)

   assert len(ae)==len(ve)==3 and all(float(x['start_time'])==0 for x in meta)
   for stream in ['v','a']:
    info=json.loads(run('ffprobe','-loglevel','error','-select_streams',stream,'-show_frames','-show_entries','frame=pts_time,nb_samples','-of','json',target))['frames']
    clock=0
    for frame in info:
     assert abs(float(frame['pts_time'])-clock)<.0011, (stream,clock,frame)
     clock+=.04 if stream=='v' else int(frame['nb_samples'])/48000
    assert abs(clock-float(8/s))<.0011
   for k,(t,v,a) in enumerate(zip(points,ve,ae)):
    rows.append([engine,speed,k+1,t,v,a,v-t,a-t,a-v,len(video)*40,len(audio)/48,Path(target).stat().st_size])
 assert len(rows)==18 and all(row[6]==row[7]==0 for row in rows)
 with (out/'results.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow('engine speed marker expected_ms video_ms audio_ms video_delta_ms audio_delta_ms av_delta_ms video_length_ms audio_length_ms bytes'.split());w.writerows(rows)
if __name__=='__main__':
 out=Path.cwd()/'output';out.mkdir(exist_ok=True)
 with TemporaryDirectory() as tmp:
  os.chdir(tmp)
  try:test(out)
  finally:os.chdir(out.parent)
