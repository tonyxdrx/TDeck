import sys; import os; sys.path.insert(0, os.path.dirname(__file__))
import iso
from iso import *
from creature import CMODEL
iso.CREATURES=True; iso.MODEL.update(CMODEL)
from genA import bubble

def shelf(s,x,y,dark,wall='x'):
    B(s,x,y,0,1.6,0.42,1.15,'#8B5E3C' if not dark else '#5C3D27')
    cols=['#EF4444','#F59E0B','#10B981','#3B82F6','#8B5CF6','#EC4899','#14B8A6','#F97316','#6366F1','#84CC16','#E11D48','#0EA5E9']
    k=x+1.6+y+0.42+0.01
    for row,(z0,z1) in enumerate([(0.12,0.48),(0.62,0.98)]):
        xx=x+0.1;i=row*5
        while xx<x+1.45:
            w=0.08+0.04*((i*7)%3)
            hh=z1-(0.06*((i*5)%3))
            s.add(k,s.poly([(xx,y+0.43,z0),(xx+w,y+0.43,z0),(xx+w,y+0.43,hh),(xx,y+0.43,hh)],cols[i%len(cols)]),(x,y,x+1.6,y+0.42))
            xx+=w+0.025;i+=1
def rug(s,x,y,w,d,c1,c2):
    s.base.append(s.poly([(x,y,0.01),(x+w,y,0.01),(x+w,y+d,0.01),(x,y+d,0.01)],c1))
    s.base.append(s.poly([(x+0.2,y+0.2,0.012),(x+w-0.2,y+0.2,0.012),(x+w-0.2,y+d-0.2,0.012),(x+0.2,y+d-0.2,0.012)],'none',c2,sw=2))
def frame(s,x,z,w,h,c,face='x',inner=None):
    if face=='x':
        s.add(-9,s.poly([(x,0.09,z),(x+w,0.09,z),(x+w,0.09,z+h),(x,0.09,z+h)],c,'#1F2937',sw=1.5))
        if inner: s.add(-8.9,s.poly([(x+0.12,0.1,z+0.12),(x+w*0.55,0.1,z+0.12),(x+w*0.55,0.1,z+h*0.6),(x+0.12,0.1,z+h*0.6)],inner))
    else:
        s.add(-9,s.poly([(0.09,x,z),(0.09,x+w,z),(0.09,x+w,z+h),(0.09,x,z+h)],c,'#1F2937',sw=1.5))
        if inner: s.add(-8.9,s.poly([(0.1,x+0.12,z+0.12),(0.1,x+w*0.55,z+0.12),(0.1,x+w*0.55,z+h*0.6),(0.1,x+0.12,z+h*0.6)],inner))
def lamp(s,x,y,dark):
    B(s,x-0.08,y-0.08,0,0.16,0.16,1.0,'#374151')
    cx,cy=s.P(x,y,1.15)
    g=''
    if dark: g+=f'<circle cx="{cx}" cy="{cy+18}" r="46" fill="url(#glow)"/>'
    g+=f'<path d="M{cx-10} {cy+6}l4 -14h12l4 14z" fill="#FDE68A"/>'
    s.add(x+y+0.2,g,(x-0.1,y-0.1,x+0.1,y+0.1))
def beanbag(s,x,y,c):
    cx,cy=s.P(x,y,0)
    s.add(x+y,f'<ellipse cx="{cx}" cy="{cy-6}" rx="20" ry="13" fill="{c}"/><ellipse cx="{cx-4}" cy="{cy-11}" rx="10" ry="5" fill="{shade(c,1.3)}" fill-opacity="0.7"/>',(x-0.4,y-0.4,x+0.4,y+0.4))
def server(s,x,y,dark):
    B(s,x,y,0,0.7,0.6,1.3,'#1F2937')
    k=x+0.7+y+0.6+0.01
    for i in range(6):
        zz=0.15+i*0.18
        for j,c in enumerate(['#22C55E','#22D3EE','#F59E0B']):
            px,py=s.P(x+0.7,y+0.12+j*0.12,zz)
            s.add(k,f'<circle cx="{px}" cy="{py}" r="1.6" fill="{c}"/>',(x,y,x+0.7,y+0.6))
def aquarium(s,x,y):
    B(s,x,y,0,1.3,0.5,0.4,'#4B5563')
    s.box(x+0.05,y+0.05,0.4,1.2,0.4,0.55,'#BAE6FD','#38BDF8','#0EA5E9',op=0.75)
    k=x+1.3+y+0.5+0.02
    for (fx,fz,c) in [(0.35,0.62,'#F97316'),(0.8,0.75,'#FACC15'),(0.6,0.55,'#EC4899')]:
        px,py=s.P(x+fx,y+0.46,fz)
        s.add(k,f'<ellipse cx="{px}" cy="{py}" rx="4" ry="2.4" fill="{c}"/><path d="M{px+4} {py}l3 -2.5v5z" fill="{c}"/>',(x,y,x+1.3,y+0.5))
def arcade(s,x,y):
    B(s,x,y,0,0.6,0.6,1.25,'#7C3AED')
    px,py=s.P(x+0.6,y+0.3,0.95)
    s.add(x+0.6+y+0.6+0.01,f'<rect x="{px-6}" y="{py-10}" width="13" height="11" rx="2" fill="#0F172A" stroke="#22D3EE"/><circle cx="{px-2}" cy="{py+8}" r="2" fill="#F43F5E"/><circle cx="{px+4}" cy="{py+9}" r="2" fill="#FACC15"/>',(x,y,x+0.6,y+0.6))
def fridge(s,x,y): B(s,x,y,0,0.7,0.6,1.3,'#E5E7EB')
def cups(s,x,y,z):
    for i,c in enumerate(['#EF4444','#3B82F6','#10B981']):
        px,py=s.P(x+i*0.25,y,z)
        s.add(x+y+3,f'<rect x="{px-3}" y="{py-7}" width="6" height="7" rx="1.5" fill="{c}"/>',(x+i*0.25-0.05,y-0.05,x+i*0.25+0.05,y+0.05))
def string_lights(s,x1,x2,y,z):
    pts=[]; cols=['#F43F5E','#FACC15','#22D3EE','#A3E635','#F472B6']
    n=int((x2-x1)/0.45)
    path='M'
    for i in range(n+1):
        xx=x1+i*(x2-x1)/n; zz=z-0.12*(1 if i%2 else 0)
        px,py=s.P(xx,y,zz); path+=f'{px} {py} '
        pts.append((px,py,cols[i%5]))
    g=f'<path d="{path}" fill="none" stroke="#6B7280" stroke-width="1"/>'+''.join(f'<circle cx="{a}" cy="{b+3}" r="3" fill="{c}"/>' for a,b,c in pts)
    s.add(-7,g)

def sceneF(dark=False):
    s=Iso(ox=530,oy=118)
    if not dark:
        T=dict(slab_top='#F6F1E8',slab='#D3C7B4',wall='#FFFFFF',corr='#F3EBDD',rech='#D8CCFF',chef='#FFD8A6',page='#BDE3FF',reun='#BDF2D2',cafe='#FFD9A3',oll='#BFF3EC',rug1='#C4B5FD',rug2='#7C3AED')
    else:
        T=dict(slab_top='#1A2230',slab='#0F151D',wall='#263042',corr='#1C2431',rech='#2A2348',chef='#3A2A1A',page='#16304A',reun='#173A2C',cafe='#3B2617',oll='#123A3A',rug1='#3B2F6B',rug2='#A78BFA')
    W,H=22,14
    defs='<defs><radialGradient id="glow"><stop offset="0" stop-color="#FDE68A" stop-opacity="0.55"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></radialGradient></defs>'
    s.base.append(defs)
    s.base.append(s.boxsvg(0,0,-0.4,W,H,0.4,T['slab_top'],shade(T['slab'],1.0),shade(T['slab'],0.85)))
    for (x,y,w,d,c) in [(0,0,8,6,T['rech']),(8,0,6,6,T['chef']),(14,0,8,6,T['page']),(0,6,22,2,T['corr']),(0,8,6,6,T['reun']),(6,8,8,6,T['cafe']),(14,8,8,6,T['oll'])]:
        s.floor(x,y,w,d,c,'#00000018')
    # corridor runner
    rug(s,0.6,6.55,20.8,0.9,'#F87171' if not dark else '#7F1D1D','#FECACA' if not dark else '#F87171')
    rug(s,1.0,2.6,5.6,2.4,T['rug1'],T['rug2'])
    rug(s,9.2,2.8,4.2,2.6,'#FDBA74' if not dark else '#7C2D12','#EA580C')
    rug(s,8.8,10.6,4.4,3.0,'#FCA5A5' if not dark else '#7F1D1D','#DC2626')
    # exterior walls with colored bands per room
    wall_x(s,0,W,0,1.6,T['wall'],key=-10); wall_y(s,0,H,0,1.6,T['wall'],key=-10)
    for (a,b,c) in [(0,8,'#8B5CF6'),(8,14,'#F97316'),(14,22,'#3B82F6')]:
        s.add(-9.5,s.poly([(a,0.08,1.25),(b,0.08,1.25),(b,0.08,1.45),(a,0.08,1.45)],c))
    for (a,b,c) in [(0,6,'#8B5CF6'),(6,8,'#EF4444'),(8,14,'#22C55E')]:
        s.add(-9.5,s.poly([(0.08,a,1.25),(0.08,b,1.25),(0.08,b,1.45),(0.08,a,1.45)],c))
    # wall decor
    frame(s,0.8,0.5,1.1,0.6,'#FDE68A',inner='#F472B6'); frame(s,2.4,0.45,2.2,0.7,'#FFFFFF')
    for i,c in enumerate(['#FDE047','#86EFAC','#F9A8D4','#93C5FD','#FDBA74','#C4B5FD']):
        s.add(-8.8,s.poly([(2.6+(i%3)*0.62,0.1,0.85-(i//3)*0.28),(2.95+(i%3)*0.62,0.1,0.85-(i//3)*0.28),(2.95+(i%3)*0.62,0.1,1.08-(i//3)*0.28),(2.6+(i%3)*0.62,0.1,1.08-(i//3)*0.28)],c))
    s.add(-9,s.poly([(9.0,0.09,0.5),(12.8,0.09,0.5),(12.8,0.09,1.2),(9.0,0.09,1.2)],'#0F172A'))
    for i,(t,c) in enumerate([(0.9,'#22C55E'),(0.6,'#F59E0B'),(0.35,'#3B82F6'),(0.75,'#EC4899')]):
        zz=1.06-i*0.14
        s.add(-8.9,s.poly([(9.3,0.1,zz),(9.3+3.2*t,0.1,zz),(9.3+3.2*t,0.1,zz+0.07),(9.3,0.1,zz+0.07)],c))
    frame(s,15.0,0.5,1.2,0.7,'#0F172A',inner='#22D3EE'); frame(s,20.0,0.55,1.3,0.6,'#FDE68A',inner='#3B82F6')
    frame(s,1.0,0.5,1.3,0.7,'#FFFFFF','y',inner='#34D399'); frame(s,3.2,0.6,1.2,0.6,'#FDE68A','y')
    frame(s,9.3,0.5,1.4,0.7,'#F9A8D4','y',inner='#FB923C'); frame(s,11.6,0.5,1.4,0.7,'#BFDBFE','y',inner='#6366F1')
    string_lights(s,6.3,13.7,8.05,1.05)
    # partitions
    wall_y(s,0,6,8,1.05,None,glass=True); wall_y(s,0,6,14,1.05,None,glass=True)
    wall_x(s,8,10.3,6,1.05,None,glass=True); wall_x(s,11.7,14,6,1.05,None,glass=True)
    for a,b in [(0,3.3),(4.7,8)]: wall_x(s,a,b,6,0.55,'#A78BFA')
    for a,b in [(14,17.3),(18.7,22)]: wall_x(s,a,b,6,0.55,'#60A5FA')
    for a,b in [(0,2.3),(3.7,6)]: wall_x(s,a,b,8,0.55,'#34D399')
    for a,b in [(14,17.3),(18.7,22)]: wall_x(s,a,b,8,0.55,'#2DD4BF')
    for a,b in [(6,6.8),(13.2,14)]: wall_x(s,a,b,8,0.55,'#FB923C')
    wall_y(s,8,14,6,0.55,'#FB923C'); wall_y(s,8,14,14,0.55,'#2DD4BF')
    B(s,0,H-0.1,0,W,0.1,0.12,'#BDB3A3' if not dark else '#334155',key=60); B(s,W-0.1,0,0,0.1,H,0.12,'#BDB3A3' if not dark else '#334155',key=60)
    dk=dark
    # Recherche
    for (x,y,w,n,m,st,task) in [(0.6,1.0,1.9,'quartz','Antigravity','travaille','PRIX RAM · 7/10'),(3.3,1.0,1.3,'aster','Claude','travaille',None),(5.9,1.0,1.3,'thorn','Codex','attend',None)]:
        ax=x+w/2; chair(s,ax,y,c='#6D28D9'); agent(s,ax,y,n,m,st,dark=dk,task=task); desk(s,x,y,dark=dk,screen=STATE[st][0],wide=w,wood='#F5D0A9' if not dk else '#6B5040')
    bubble(s,6.55,1.0,'?','#D97706')
    for (x,y,n,m,st) in [(0.9,3.4,'lumen','Kimi','travaille'),(3.3,3.4,None,None,None)]:
        chair(s,x+0.65,y,c='#6D28D9' if n else '#A1A1AA')
        if n: agent(s,x+0.65,y,n,m,st,dark=dk)
        desk(s,x,y,dark=dk,screen=STATE[st][0] if st else '#CBD5E1',wood='#F5D0A9' if not dk else '#6B5040')
    shelf(s,6.1,0.1,dk); beanbag(s,6.6,4.6,'#F472B6'); plant(s,7.5,5.4,1.3,dk); plant(s,0.5,5.4,1.1,dk); lamp(s,5.6,3.4,dk)
    # Chef
    chair(s,10.4,1.3,c='#B45309'); agent(s,10.4,1.3,'plume','Claude','travaille',dark=dk,task='Relecture R1'); desk(s,9.5,1.3,dark=dk,screen='#2563EB',wide=1.8,wood='#C2410C')
    B(s,11.2,3.4,0,0.9,0.9,0.45,'#FB923C'); B(s,12.6,3.4,0,0.9,0.9,0.45,'#FB923C')
    B(s,11.0,4.6,0,1.6,0.8,0.32,'#FDE68A' if not dk else '#78350F')
    plant(s,13.5,0.5,1.3,dk); plant(s,8.6,4.9,1.0,dk); lamp(s,13.4,5.3,dk)
    # Page
    for (x,y,w,n,m,st,task,pose) in [(14.6,1.0,1.9,'cinder','Codex','attend','Attend ta réponse',None),(17.4,1.0,1.3,'rook','Claude','fini',None,'armsup'),(20.0,1.0,1.3,'egret','GLM','bloque',None,'headhand')]:
        ax=x+w/2; chair(s,ax,y,c='#1D4ED8')
        if st=='fini': agent(s,ax,y-0.55,n,m,st,seat=False,pose=pose,dark=dk,ldy=-12)
        else: agent(s,ax,y,n,m,st,pose=pose,dark=dk,task=task)
        desk(s,x,y,dark=dk,screen=STATE[st][0],wide=w,wood='#F5D0A9' if not dk else '#6B5040')
    bubble(s,20.65,1.0,'!','#DC2626')
    for (x,y) in [(17.4,3.3),(20.0,3.3)]:
        chair(s,x+0.65,y,c='#A1A1AA'); desk(s,x,y,dark=dk,screen='#CBD5E1',wood='#F5D0A9' if not dk else '#6B5040')
    server(s,14.6,4.6,dk); server(s,15.4,4.6,dk); plant(s,21.5,5.4,1.2,dk)
    # Réunion
    B(s,1.4,9.8,0,3.0,1.4,0.42,'#FFFFFF' if not dk else '#334155')
    for (cx,cy,c) in [(1.9,9.4,'#10B981'),(2.9,9.4,'#F59E0B'),(3.9,9.4,'#3B82F6'),(1.9,11.6,'#EC4899'),(2.9,11.6,'#8B5CF6'),(3.9,11.6,'#EF4444')]: B(s,cx-0.2,cy-0.2,0,0.4,0.4,0.3,c)
    plant(s,5.4,13.3,1.2,dk); plant(s,0.6,13.3,1.0,dk); lamp(s,5.3,8.8,dk)
    # Café
    B(s,6.7,8.35,0,2.8,0.65,0.55,'#B45309'); B(s,7.0,8.45,0.55,0.45,0.4,0.45,'#111827'); cups(s,8.1,8.7,0.55)
    fridge(s,9.7,8.3); arcade(s,13.2,8.4)
    B(s,9.4,11.25,0,2.4,0.35,0.75,'#DB2777',key=9.4+11.25+0.2); B(s,9.4,11.6,0,2.4,0.8,0.32,'#EC4899',key=9.4+11.6+0.1)
    agent(s,10.6,11.95,'xenon','MiniMax','repos',dark=dk)
    B(s,9.9,12.8,0,1.4,0.7,0.25,'#FDE68A' if not dk else '#92400E')
    for (cx,cy) in [(12.6,10.0)]:
        B(s,cx-0.45,cy-0.45,0,0.9,0.9,0.45,'#FFFFFF' if not dk else '#475569')
        for (dx,dy,c) in [(-0.8,0,'#22C55E'),(0,-0.8,'#3B82F6')]: B(s,cx+dx-0.18,cy+dy-0.18,0,0.36,0.36,0.32,c)
    beanbag(s,7.2,12.4,'#22D3EE'); beanbag(s,13.0,12.6,'#A3E635')
    plant(s,6.6,13.4,1.2,dk); plant(s,13.5,13.4,1.0,dk)
    # Ollama
    for (x,y,n,m,st) in [(14.8,9.2,'kimi','Kimi','repos'),(17.4,9.2,'mist','GLM','bloque'),(19.9,9.2,'maxi','MiniMax','attend'),(17.4,11.6,'spark','DeepSeek','repos')]:
        chair(s,x+0.65,y,c='#0F766E'); agent(s,x+0.65,y,n,m,st,dark=dk); desk(s,x,y,dark=dk,screen=STATE[st][0],wood='#F5D0A9' if not dk else '#6B5040')
    aquarium(s,20.0,11.7); plant(s,14.6,13.3,1.2,dk); plant(s,21.5,8.6,1.0,dk)
    sign(s,3.2,5.3,'PÔLE RECHERCHE','#7C3AED','Antigravity')
    sign(s,10.4,5.6,'BUREAU DU CHEF','#EA580C','Claude')
    sign(s,21.6,2.6,'PÔLE PAGE','#2563EB','Codex')
    sign(s,3.0,13.0,'SALLE DE RÉUNION','#059669')
    sign(s,10.0,13.6,'CAFÉ · SALON','#DB2777')
    sign(s,16.4,13.6,'PÔLE OLLAMA','#0D9488','Kimi · GLM · MiniMax · DeepSeek')
    return s
if __name__=='__main__':
  for dark,name in [(False,'F_light'),(True,'F_dark')]:
    s=sceneF(dark)
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 700" width="1280" height="700" role="img" aria-label="Plateau unique décoré, thème {"sombre" if dark else "clair"}, agents en créatures par famille" font-family="Inter, system-ui, sans-serif">{s.render()}</svg>'
    open(name+'.svg','w').write(svg); print(name,len(svg))
