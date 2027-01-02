# site/wood.webp(월넛 판자 무늬)를 만든다. 남의 사진을 쓰지 않는다. python3 tools/wood.py
# 나이테 거리장을 길게 늘인 잡음으로 휘게 해서 만든다
import numpy as np
from PIL import Image,ImageFilter
rng=np.random.default_rng(7)
W,H=1200,1200
def noise(w,h,gx,gy):
    # 위아래를 이어 붙여도 이음새가 없게 양끝에 반대쪽 줄을 덧댄다. gy는 h의 약수
    g=rng.random((gy,gx)).astype('f4'); g=np.concatenate([g[-2:],g,g[:2]]); c=h//gy
    return np.asarray(Image.fromarray(g).resize((w,c*(gy+4)),Image.BICUBIC))[2*c:2*c+h]
n=4; pw=W//n; im=np.zeros((H,W,3),'f4')
dark=np.array([50,27,16]); mid=np.array([88,50,30]); lite=np.array([122,74,45])
for k in range(n):
    x=np.linspace(-1,1,pw)[None,:]; c=rng.uniform(-.7,.7)
    warp=noise(pw,H,3,3)*1.1+noise(pw,H,5,6)*.35
    d=np.sqrt((x-c)**2*9+ .15)+warp*1.6
    ring=(d*rng.uniform(5,7))%1; ring=np.where(ring<.82,ring/.82,(1-ring)/.18)
    fine=noise(pw,H,pw//2,24)*.5+noise(pw,H,pw,60)*.5
    tone=.30+.34*ring**1.6*.9+.30*(fine-.5)+.28*(noise(pw,H,2,3)-.5)+rng.uniform(-.06,.06)
    pore=(noise(pw,H,pw,120)>.80)*noise(pw,H,pw//2,40); tone-=.16*pore
    t=np.clip(tone,0,1)[...,None]
    col=np.where(t<.5,dark+(mid-dark)*t*2,mid+(lite-mid)*(t*2-1))
    e=np.ones(pw); e[:2]=.38; e[2:4]=1.16; e[-2:]=.55
    im[:,k*pw:(k+1)*pw]=col*e[None,:,None]
Image.fromarray(np.clip(im,0,255).astype('u1')).filter(ImageFilter.GaussianBlur(.5)).save('/tmp/wood.png')
Image.open('/tmp/wood.png').save('site/wood.webp',quality=62,method=6)
import os;print(os.path.getsize('site/wood.webp')//1024,'KB')
