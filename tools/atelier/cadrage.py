# cadrage auto (27 déc. 2026) : pose YOLO (yolo11m-pose.pt) -> yeux, taille du visage F, haut des genoux
# usage : python3 tools/atelier/cadrage.py id1,id2,... (ou "all") -> /tmp/cadrage.json  {id:{ex,ey,F,ktop,cx}}
import sys,json,re,statistics as st,numpy as np
from PIL import Image
from ultralytics import YOLO
A='public/assets/'
def ids_all():
    s=open('public/index.html',encoding='utf-8').read(); seg=s[s.index('const CONFIG = {'):][:300000]
    return [a for a,b in re.findall(r'(\w+):\s*"assets/(\w+)\.webp"',re.search(r'imgs:\s*\{(.*?)\}',seg,re.S).group(1))]
def onbg(im):
    b=Image.new('RGBA',(540*3,810*3),(128,128,128,255)); b.alpha_composite(im,(540,810)); return b
def best(m,arr):
    r=m(arr,verbose=False)[0]
    if r.keypoints is None or not len(r.keypoints.data): return None
    return r.keypoints.data[int(r.boxes.conf.argmax())].tolist()
def detect(m,id):
    im=Image.open(A+id+'.webp').convert('RGBA').resize((540,810),Image.LANCZOS); B=onbg(im)
    k=best(m,np.array(B.crop((540,810,1080,1620)).convert('RGB'))[:,:,::-1])
    if not k or min(k[1][2],k[2][2])<.5 or k[0][2]<.5: return None
    ex=(k[1][0]+k[2][0])/2; ey=(k[1][1]+k[2][1])/2
    s=308; x0=ex-s/2; y0=ey-s*.4
    h=best(m,np.array(B.crop((round(x0+540),round(y0+810),round(x0+540+s),round(y0+810+s))).resize((640,640),Image.LANCZOS).convert('RGB'))[:,:,::-1])
    if not h or min(h[1][2],h[2][2])<.5: return None
    f=s/640; ex=x0+(h[1][0]+h[2][0])/2*f; ey=y0+(h[1][1]+h[2][1])/2*f
    ed=((h[1][0]-h[2][0])**2+(h[1][1]-h[2][1])**2)**.5*f; dn=(h[0][1]-(h[1][1]+h[2][1])/2)*f
    ear=abs(h[3][0]-h[4][0])*f if min(h[3][2],h[4][2])>.3 else 0
    if ed<5 or dn/ed<.5: F=137.0
    else: F=137*st.median([ed/39,dn/24]+([ear/92] if ear else []))
    kc=[q for q in (k[13],k[14]) if q[2]>.5]
    ktop=min(q[1] for q in kc)-.25*F if kc else ey+4.5*F
    bx=[k[i][0] for i in (5,6,11,12) if k[i][2]>.5]
    return dict(ex=ex,ey=ey,F=F,ktop=min(ktop,810),cx=float(np.mean(bx)) if bx else ex)
if __name__=='__main__':
    ids=ids_all() if sys.argv[1]=='all' else sys.argv[1].split(',')
    m=YOLO(sys.argv[2] if len(sys.argv)>2 else '/tmp/pose/yolo11m-pose.pt'); out={}
    for i,id in enumerate(ids):
        try: out[id]=detect(m,id)
        except Exception as e: out[id]=None; print(id,e)
        if i%25==0: print(i,len(ids),flush=True)
    json.dump(out,open('/tmp/cadrage.json','w'))
