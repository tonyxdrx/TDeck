import sys; import os; sys.path.insert(0, os.path.dirname(__file__))
import iso
from iso import *
from creature import CMODEL
iso.CREATURES=True; iso.MODEL.update(CMODEL)
from genA import bubble
from genF import shelf,rug,lamp,beanbag,server,aquarium,arcade,fridge,cups

def room(s,x,y,w,d,floor,wallc,front_doors=None,right_doors=None,back=True,left=True,front=True,right=True,hb=1.15,hf=0.42,glass=False):
    s.floor(x,y,w,d,floor,'#00000018')
    if back: wall_x(s,x,x+w,y,hb,wallc,glass=glass)
    if left: wall_y(s,y,y+d,x,hb,wallc,glass=glass)
    if front:
        segs=[(x,x+w)]
        for (a,b) in (front_doors or []):
            segs=[t for s0 in segs for t in ([(s0[0],a),(b,s0[1])] if s0[0]<a<b<s0[1] else [s0])]
        for a,b in segs: wall_x(s,a,b,y+d,hf,wallc,glass=glass)
    if right:
        segs=[(y,y+d)]
        for (a,b) in (right_doors or []):
            segs=[t for s0 in segs for t in ([(s0[0],a),(b,s0[1])] if s0[0]<a<b<s0[1] else [s0])]
        for a,b in segs: wall_y(s,a,b,x+w,hf,wallc,glass=glass)

def wframe(s,x0,y0,x1,y1,z,h,c,inner=None):
    s.add(-9,s.poly([(x0,y0,z),(x1,y1,z),(x1,y1,z+h),(x0,y0,z+h)],c,'#1F2937',sw=1.2))
    if inner:
        s.add(-8.9,s.poly([(x0+(x1-x0)*0.1,y0+(y1-y0)*0.1,z+0.1),(x0+(x1-x0)*0.55,y0+(y1-y0)*0.55,z+0.1),(x0+(x1-x0)*0.55,y0+(y1-y0)*0.55,z+h*0.6),(x0+(x1-x0)*0.1,y0+(y1-y0)*0.1,z+h*0.6)],inner))

def tree(s,x,y,sz,dark):
    B(s,x-0.12,y-0.12,0,0.24,0.24,0.9*sz,'#7C4A2D')
    cx,cy=s.P(x,y,0.9*sz+0.5*sz); r=22*sz
    s.add(x+y+0.4,f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#22A35A"/><circle cx="{cx-8*sz}" cy="{cy-7*sz}" r="{r*0.6}" fill="#3CC774"/><circle cx="{cx+9*sz}" cy="{cy+3*sz}" r="{r*0.55}" fill="#178A48"/>',(x-0.3,y-0.3,x+0.3,y+0.3))

def flowers(s,x,y,n,dark):
    import random; random.seed(int(x*10+y))
    g=''
    for i in range(n):
        px,py=s.P(x+random.random()*1.6,y+random.random()*1.6,0)
        c=random.choice(['#F472B6','#FDE047','#F87171','#A78BFA','#FFFFFF'])
        g+=f'<circle cx="{px}" cy="{py}" r="2.4" fill="{c}"/>'
    s.base.append(g)

def sceneG(dark=False):
    s=Iso(ox=548,oy=104,tw=48,th=24,zh=26)
    if not dark:
        T=dict(grass='#9BE38B',grass2='#7ED07A',slab_top='#F6F1E8',slab='#D3C7B4',wall='#FFFFFF',corr='#F1E8D8',rech='#D8CCFF',chef='#FFD8A6',page='#BDE3FF',reun='#BDF2D2',cafe='#FFD9A3',oll='#BFF3EC',nook='#FDE2F3',wood='#F5D0A9')
    else:
        T=dict(grass='#1F4D2E',grass2='#173D24',slab_top='#1A2230',slab='#0F151D',wall='#263042',corr='#1C2431',rech='#2A2348',chef='#3A2A1A',page='#16304A',reun='#173A2C',cafe='#3B2617',oll='#123A3A',nook='#3A1D33',wood='#6B5040')
    dk=dark
    s.base.append('<defs><radialGradient id="glow"><stop offset="0" stop-color="#FDE68A" stop-opacity="0.55"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></radialGradient></defs>')
    # outdoor ground (garden) under everything
    s.base.append(s.boxsvg(-0.6,-0.6,-0.7,27.2,18.8,0.3,T['grass'],shade(T['grass'],0.8),shade(T['grass'],0.65)))
    # building slabs (L shape)
    s.base.append(s.boxsvg(0,0,-0.4,26,9.6,0.4,T['slab_top'],T['slab'],shade(T['slab'],0.85)))
    s.base.append(s.boxsvg(6,9.6,-0.4,20,8,0.4,T['slab_top'],T['slab'],shade(T['slab'],0.85)))
    s.floor(0,0,26,9.6,T['corr']); s.floor(6,9.6,20,8,T['corr'])
    # garden path stones + flowers
    for i,(gx,gy) in enumerate([(5.2,10.4),(4.4,11.4),(3.6,12.5),(3.0,13.7),(2.6,15.0),(2.4,16.3)]):
        p=[(gx,gy,-0.39),(gx+0.7,gy,-0.39),(gx+0.7,gy+0.6,-0.39),(gx,gy+0.6,-0.39)]
        s.base.append(s.poly(p,'#E7E0D2' if not dk else '#3B4556'))
    flowers(s,0.6,10.6,14,dk); flowers(s,3.8,15.6,12,dk)
    # main hall runner
    rug(s,0.6,7.6,24.8,0.9,'#F87171' if not dk else '#7F1D1D','#FECACA' if not dk else '#F87171')
    # exterior walls back
    wall_x(s,0,26,0,1.6,T['wall'],key=-10); wall_y(s,0,9.6,0,1.6,T['wall'],key=-10)
    for x0 in [9.6,16.4]:
        s.add(-9,s.poly([(x0,0.08,0.5),(x0+0.7,0.08,0.5),(x0+0.7,0.08,1.3),(x0,0.08,1.3)],'#BFE0F2','#9CC7DF'))
    for y0 in [7.2]:
        s.add(-9,s.poly([(0.08,y0,0.5),(0.08,y0+1.4,0.5),(0.08,y0+1.4,1.3),(0.08,y0,1.3)],'#BFE0F2','#9CC7DF'))
    wframe(s,10.6,0.09,11.6,0.09,0.55,0.6,'#FDE68A','#F472B6'); wframe(s,13.6,0.09,15.2,0.09,0.55,0.6,'#FFFFFF','#34D399')
    # rooms (separated by corridors)
    room(s,0,0,8.8,6.6,T['rech'],'#A78BFA',front_doors=[(3.6,5.0)],right_doors=[(4.6,5.8)],back=False,left=False)
    room(s,10.6,1.6,5.2,4.8,T['chef'],'#FB923C',front_doors=[(12.6,13.8)],glass=True)
    room(s,17.6,0,8.4,6.6,T['page'],'#60A5FA',front_doors=[(20.4,21.8)],right=False,back=False)
    room(s,6.8,10.4,7.4,6.4,T['cafe'],'#FB923C',front=False,right=False)
    room(s,15.2,10.4,4.4,4.0,T['reun'],'#34D399',front_doors=[(16.8,18)])
    room(s,20.4,10.4,5.6,7.2,T['oll'],'#2DD4BF',right=False,front=False,front_doors=[])
    s.floor(15.2,15.0,4.4,2.6,T['nook'])
    # wall bands
    for (a,b,c) in [(0,8.8,'#8B5CF6'),(17.6,26,'#3B82F6')]:
        s.add(-9.5,s.poly([(a,0.08,1.25),(b,0.08,1.25),(b,0.08,1.45),(a,0.08,1.45)],c))
    s.add(-9.5,s.poly([(0.08,0,1.25),(0.08,6.6,1.25),(0.08,6.6,1.45),(0.08,0,1.45)],'#8B5CF6'))
    # Recherche
    rug(s,1.0,3.0,5.4,2.6,'#C4B5FD' if not dk else '#3B2F6B','#7C3AED' if not dk else '#A78BFA')
    wframe(s,2.6,0.09,4.8,0.09,0.45,0.75,'#FFFFFF')
    for i,c in enumerate(['#FDE047','#86EFAC','#F9A8D4','#93C5FD','#FDBA74','#C4B5FD']):
        s.add(-8.8,s.poly([(2.8+(i%3)*0.66,0.1,0.85-(i//3)*0.28),(3.2+(i%3)*0.66,0.1,0.85-(i//3)*0.28),(3.2+(i%3)*0.66,0.1,1.08-(i//3)*0.28),(2.8+(i%3)*0.66,0.1,1.08-(i//3)*0.28)],c))
    wframe(s,0.09,1.0,0.09,2.4,0.5,0.7,'#FFFFFF','#34D399')
    for (x,y,w,n,m,st,task) in [(0.8,1.4,1.9,'quartz','Antigravity','travaille','PRIX RAM · 7/10'),(3.9,1.4,1.3,'aster','Claude','travaille',None),(6.6,1.4,1.3,'thorn','Codex','attend',None)]:
        ax=x+w/2; chair(s,ax,y,c='#6D28D9'); agent(s,ax,y,n,m,st,dark=dk,task=task); desk(s,x,y,dark=dk,screen=STATE[st][0],wide=w,wood=T['wood'])
    bubble(s,7.25,1.4,'?','#D97706')
    for (x,y,n,m,st) in [(1.0,4.2,'lumen','Kimi','travaille'),(3.9,4.2,None,None,None)]:
        chair(s,x+0.65,y,c='#6D28D9' if n else '#A1A1AA')
        if n: agent(s,x+0.65,y,n,m,st,dark=dk)
        desk(s,x,y,dark=dk,screen=STATE[st][0] if st else '#CBD5E1',wood=T['wood'])
    shelf(s,6.9,4.6,dk); plant(s,8.3,0.5,1.2,dk); lamp(s,6.4,3.2,dk); beanbag(s,8.1,6.0,'#F472B6')
    # Chef
    rug(s,11.2,3.8,3.8,2.2,'#FDBA74' if not dk else '#7C2D12','#EA580C')
    chair(s,13.2,2.4,c='#B45309'); agent(s,13.2,2.4,'plume','Claude','travaille',dark=dk,task='Relecture R1'); desk(s,12.3,2.4,dark=dk,screen='#2563EB',wide=1.8,wood='#C2410C')
    B(s,11.2,4.4,0,0.8,0.8,0.45,'#FB923C'); B(s,14.0,4.4,0,0.8,0.8,0.45,'#FB923C'); plant(s,15.3,2.0,1.1,dk)
    # small corridor decor
    plant(s,9.7,0.6,1.0,dk); plant(s,16.7,0.6,1.0,dk); lamp(s,9.7,5.6,dk); lamp(s,16.7,5.6,dk)
    # Page
    for (x,y,w,n,m,st,task,pose) in [(18.2,1.4,1.9,'cinder','Codex','attend','Attend ta réponse',None),(21.2,1.4,1.3,'rook','Claude','fini',None,'armsup'),(23.8,1.4,1.3,'egret','GLM','bloque',None,'headhand')]:
        ax=x+w/2; chair(s,ax,y,c='#1D4ED8')
        if st=='fini': agent(s,ax,y-0.55,n,m,st,seat=False,pose=pose,dark=dk,ldy=-12)
        else: agent(s,ax,y,n,m,st,pose=pose,dark=dk,task=task)
        desk(s,x,y,dark=dk,screen=STATE[st][0],wide=w,wood=T['wood'])
    bubble(s,24.45,1.4,'!','#DC2626')
    for (x,y) in [(21.2,4.2),(23.8,4.2)]:
        chair(s,x+0.65,y,c='#A1A1AA'); desk(s,x,y,dark=dk,screen='#CBD5E1',wood=T['wood'])
    server(s,18.2,4.6,dk); server(s,19.0,4.6,dk); plant(s,25.5,6.1,1.1,dk)
    # Café
    rug(s,7.6,12.8,4.4,3.0,'#FCA5A5' if not dk else '#7F1D1D','#DC2626')
    B(s,7.2,10.7,0,2.8,0.65,0.55,'#B45309'); B(s,7.5,10.8,0.55,0.45,0.4,0.45,'#111827'); cups(s,8.6,11.05,0.55)
    fridge(s,10.3,10.6); arcade(s,13.3,10.7)
    B(s,8.0,13.2,0,2.4,0.35,0.75,'#DB2777',key=21.4); B(s,8.0,13.55,0,2.4,0.8,0.32,'#EC4899',key=21.5)
    agent(s,9.2,13.9,'xenon','MiniMax','repos',dark=dk)
    B(s,8.5,14.8,0,1.4,0.7,0.25,'#FDE68A' if not dk else '#92400E')
    B(s,12.0,13.0,0,0.9,0.9,0.45,'#FFFFFF' if not dk else '#475569'); B(s,12.1,12.2,0,0.36,0.36,0.32,'#22C55E'); B(s,11.2,13.1,0,0.36,0.36,0.32,'#3B82F6')
    beanbag(s,12.6,15.6,'#A3E635'); plant(s,7.2,16.4,1.2,dk); plant(s,13.8,16.4,1.0,dk)
    # Réunion
    B(s,15.9,11.4,0,2.8,1.2,0.42,'#FFFFFF' if not dk else '#334155')
    for (cx,cy,c) in [(16.4,11.0,'#10B981'),(17.4,11.0,'#F59E0B'),(18.4,11.0,'#3B82F6'),(16.4,13.0,'#EC4899'),(17.4,13.0,'#8B5CF6'),(18.4,13.0,'#EF4444')]: B(s,cx-0.2,cy-0.2,0,0.4,0.4,0.3,c)
    wframe(s,15.6,10.49,19.2,10.49,0.5,0.6,'#0F172A','#22D3EE')
    # nook
    beanbag(s,16.2,16.2,'#22D3EE'); beanbag(s,17.6,16.6,'#F472B6'); plant(s,19.2,15.4,1.2,dk); lamp(s,15.6,15.4,dk)
    # Ollama
    for (x,y,n,m,st) in [(20.9,11.2,'kimi','Kimi','repos'),(23.6,11.2,'mist','GLM','bloque'),(20.9,13.8,'maxi','MiniMax','attend'),(23.6,13.8,'spark','DeepSeek','repos')]:
        chair(s,x+0.65,y,c='#0F766E'); agent(s,x+0.65,y,n,m,st,dark=dk); desk(s,x,y,dark=dk,screen=STATE[st][0],wood=T['wood'])
    aquarium(s,21.0,16.2); plant(s,25.4,16.9,1.1,dk)
    # garden
    tree(s,1.2,10.8,1.3,dk); tree(s,4.6,16.6,1.5,dk); tree(s,0.9,15.8,1.1,dk)
    B(s,2.6,12.2,-0.4,1.4,0.5,0.35,'#B45309')
    # signs
    sign(s,2.0,6.1,'PÔLE RECHERCHE','#7C3AED','Antigravity')
    sign(s,13.2,6.1,'BUREAU DU CHEF','#EA580C','Claude')
    sign(s,24.6,6.1,'PÔLE PAGE','#2563EB','Codex')
    sign(s,10.4,16.6,'CAFÉ · SALON','#DB2777')
    sign(s,17.4,14.2,'RÉUNION','#059669')
    sign(s,23.2,17.2,'PÔLE OLLAMA','#0D9488','Kimi · GLM · MiniMax · DeepSeek')
    sign(s,1.8,14.4,'JARDIN','#15803D')
    return s
if __name__=='__main__':
    for dark,name in [(False,'G_light'),(True,'G_dark')]:
        s=sceneG(dark)
        svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 700" width="1280" height="700" role="img" aria-label="QG en L avec couloirs entre les bureaux et jardin, thème {"sombre" if dark else "clair"}" font-family="Inter, system-ui, sans-serif">{s.render()}</svg>'
        open(name+'.svg','w').write(svg); print(name,len(svg))
