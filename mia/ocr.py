import sys,json,re,hashlib,unicodedata
from pathlib import Path
import os
root=Path(os.environ['LOCALAPPDATA'])/'DPK-Mia' if getattr(sys,'frozen',False) else Path(__file__).resolve().parent
root.mkdir(exist_ok=True)

sys.path.insert(0,str(root.parent.parent/"lib"))
from PIL import Image,ImageOps,ImageTk
sample=root/'Bidrico.png'
def photo(path):
 im=ImageOps.exif_transpose(Image.open(path)).convert('RGB')
 box=im.convert('L').point(lambda i:255 if i<246 else 0).getbbox()
 if box and (box[2]-box[0])*(box[3]-box[1])<im.width*im.height*.88:
  a,b,c,d=box
  im=im.crop((max(0,a-2),max(0,b-2),min(im.width,c+2),min(im.height,d+2)))
 im.thumbnail((2600,3200))
 return im
engine=None
def scan(im):
 global engine
 import cv2,numpy as np
 from rapidocr_onnxruntime import RapidOCR
 if engine is None:engine=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1)
 g=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2GRAY)
 scale=min(2,2800/max(im.size))
 g=cv2.resize(g,None,fx=scale,fy=scale,interpolation=cv2.INTER_CUBIC)
 g=cv2.divide(g,cv2.GaussianBlur(g,(0,0),18),scale=225)
 result=engine(g,max_side_len=2400)[0] or []
 return [[round(sum(x for x,y in b)/4/scale),round(sum(y for x,y in b)/4/scale),s,round(float(c),3),round((max(y for x,y in b)-min(y for x,y in b))/scale)] for b,s,c in result]
