# applique /tmp/cadrage.json : face-/bust-<id>.webp, PZ, EYES, AF, AUTO_AT (cadrage auto, 27 déc. 2026)
import json,re,os,time,sys
from PIL import Image
A='public/assets/'
D=json.load(open(sys.argv[1] if len(sys.argv)>1 else '/tmp/cadrage.json'))
def src(id):
    p=A+'hd/'+id+'.webp'
    im=Image.open(p if os.path.exists(p) else A+id+'.webp').convert('RGBA'); return im,im.width/540
def cut(im,k,x,y,w,h,size):
    W,H=im.size; P=Image.new('RGBA',(W*3,H*3),(0,0,0,0)); P.paste(im,(W,H))
    return P.crop((round(x*k+W),round(y*k+H),round((x+w)*k+W),round((y+h)*k+H))).resize(size,Image.LANCZOS)
def frames(g):
    F,ex,ey=g['F'],g['ex'],g['ey']; h=.95*F; bh=1.2*F
    face=(ex-h/2,ey+.07*F-h/2,h,h); bust=(ex-.4*bh,ey+.22*F-bh/2,.8*bh,bh)
    top=ey-.75*F; hh=g['ktop']-top; w=.75*hh
    return face,bust,(g['cx']-w/2,top,w)
s=open('public/index.html',encoding='utf-8').read()
PZ=json.loads(re.search(r'const PZ=(\{.*?\});',s).group(1)); EY=json.loads(re.search(r'const EYES=(\{.*?\});',s).group(1)); AF={}
for id,g in D.items():
    if not g: continue
    face,bust,comb=frames(g); im,k=src(id)
    cut(im,k,*face,(96,96)).save(A+'face-'+id+'.webp','WEBP',quality=88,method=6)
    cut(im,k,*bust,(200,250)).save(A+'bust-'+id+'.webp','WEBP',quality=88,method=6)
    PZ[id]=[round(g['ex']),round(g['ey']),round(g['F']/2)]; EY[id]=[round(g['ex']),round(g['ey'])]; AF[id]=[round(v) for v in comb]+[int(time.time())]
dj=lambda o:json.dumps(o,separators=(',',':'))
s=re.sub(r'const PZ=\{.*?\};',lambda m:'const PZ='+dj(PZ)+';',s,count=1)
s=re.sub(r'const EYES=\{.*?\};',lambda m:'const EYES='+dj(EY)+';',s,count=1)
old=re.search(r'const AF=(\{.*?\});',s); AF0=json.loads(old.group(1)); AF0.update(AF)
s=s.replace(old.group(0),f'const AF={dj(AF0)};')
open('public/index.html','w',encoding='utf-8').write(s); print(len(AF),'cadrés')
