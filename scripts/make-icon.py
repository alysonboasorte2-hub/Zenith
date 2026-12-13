from PIL import Image
import sys
P = {
 '.':None,
 'a':(20,12,34),'b':(30,18,50),'c':(44,26,70),     # fundo (escuro->claro)
 's':(120,100,150),                                 # estrelas
 'W':(255,252,235),'Y':(255,224,120),'y':(250,190,80),'o':(200,130,60), # luz/ouro
 'G':(255,214,90),'g':(190,140,50),                 # coroa dourada
 'T':(96,82,146),'t':(62,52,104),'u':(150,134,200),'h':(78,52,96),'H':(110,72,110),    # torre
 'w':(255,215,110),                                 # janelas
 'C':(61,242,208),'c2':(24,150,140),
 'D':(24,150,140),'E':(150,255,235),
}
def img_from(rows, bgstops):
    n=len(rows); im=Image.new('RGBA',(n,n),(0,0,0,0)); px=im.load()
    r=max(2,n//8)
    for y in range(n):
        for x in range(n):
            cx=min(max(x,r),n-1-r); cy=min(max(y,r),n-1-r)
            if (x-cx)**2+(y-cy)**2<=r*r+(1 if n>16 else 0):
                t=y/(n-1); a,b=bgstops
                px[x,y]=tuple(int(a[i]*(1-t)+b[i]*t) for i in range(3))+(255,)
    for y,row in enumerate(rows):
        for x,ch in enumerate(row):
            c=P.get(ch)
            if c and px[x,y][3]: px[x,y]=c+(255,)
    return im
# 32x32 mestre
R32 = [
"................................",
"................................",
"...........s........y...........",
"..................hoYoh.........",
"......s..........hyWWWyh........",
".................HYWWWYH....s...",
".................hyWWWyh........",
"..................hoYoh.........",
"....................G...........",
"..................gGGGg.........",
"...................TuT..........",
"..................gGGGg.........",
"...................TuT..........",
"...s..............TwTuT.........",
"..................TTTuT.........",
"..................TwTwT.........",
"..CC.............tTTTuTT........",
"..ECCC...........tTwTTuT........",
"....DCCCC........tTTTwuT........",
".......DCCCCCCCCCCCCCCCCC.......",
"..........DDDDDCCCCCCCCCCD......",
"................tTTTTTuTT.......",
"...............ttTwTTwTuTT......",
"...............tTTTTTTTuTT......",
"..............ttTTwTTTwTuTT.....",
"..............tTTTTTTTTTuTT.....",
".............ttTwTTTwTTTTuTT....",
".............tTTTTTTTTTTTuTT....",
"............ttTTTTTTTTTTTTuTT...",
"................................",
"................................",
"................................",
]
R16 = [
"................",
"..........y.....",
".........yWy....",
".........WWW....",
".........yWy....",
"..........G.....",
".........GGG....",
".........TuT....",
".........TwT....",
".CC.....tTuT....",
"..DCCCCCCCCCC...",
"......DDCCCCCD..",
"........tTwTuT..",
".......ttTTTTuT.",
".......tTwTTTuT.",
"................",
]
for rows in (R32,R16):
    assert all(len(r)==len(rows) for r in rows), [len(r) for r in rows]
bg=((48,28,78),(14,9,24))
m32=img_from(R32,bg); m16=img_from(R16,bg)
sizes={}
sizes[16]=m16
sizes[32]=m32
sizes[48]=m16.resize((48,48),Image.NEAREST)
sizes[64]=m32.resize((64,64),Image.NEAREST)
sizes[128]=m32.resize((128,128),Image.NEAREST)
sizes[256]=m32.resize((256,256),Image.NEAREST)
out=sys.argv[1]
m32.resize((512,512),Image.NEAREST).save(out+'/icon.png')
sizes[256].save(out+'/icon.ico', sizes=[(s,s) for s in (16,24,32,48,64,128,256)], append_images=[sizes[s] for s in (16,32,48,64,128)])
# prévia lado a lado
pv=Image.new('RGBA',(256+16+128+16+64+16+48+16+32+16+16+32, 290),(236,232,226,255))
x=16
for s in (256,128,64,48,32,16):
    im=sizes[s] if s in sizes else m32.resize((s,s),Image.NEAREST)
    pv.paste(im,(x,(290-s)//2),im); x+=s+16
pv.save(out+'/preview.png')
