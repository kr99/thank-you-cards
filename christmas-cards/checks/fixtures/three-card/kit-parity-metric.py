# r5 metric (brassy px R>80, R>B+30; Rec.709 luma: median, p90, % > 235) on kit-parity.html shots, per stage.
import sys, json
from PIL import Image
def stats(img, box):
    br=[p for p in img.crop(box).getdata() if p[0]>80 and p[0]>p[2]+30]
    L=sorted(.2126*r+.7152*g+.0722*b for r,g,b in br); n=len(L)
    return dict(med=round(L[n//2]), p90=round(L[int(.9*n)]), hi=round(100*sum(l>235 for l in L)/n,2), n=n)
f, S, dpr, cols = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4])
im=Image.open(f).convert("RGB"); out={}
for i,k in enumerate(["2d","2dplain","kit","sample"]):
    c, rr = i % cols, i // cols
    x=16+c*(S+16); y=16+rr*(S+16); out[k]=stats(im,tuple(int(v*dpr) for v in (x,y,x+S,y+S)))
print(json.dumps(out))
