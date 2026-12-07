from iso import *
def bubble(s,x,y,txt,col,seat=True):
    cx,cy=s.P(x,y,0.38 if seat else 0)
    if not seat: cy-=12
    bx,by=cx-40,cy-52
    s.over.append(f'<g><rect x="{bx-2}" y="{by-11}" width="{len(txt)*7+14}" height="20" rx="10" fill="#fff" stroke="{col}" stroke-width="1.6"/><text x="{bx+5}" y="{by+3.5}" font-size="12" font-weight="800" fill="{col}">{txt}</text></g>')

def sceneA(dark=False):
    s=Iso(ox=530,oy=118)
    T = dict(
      ground='#E7ECF2', slab_top='#EFE9DF', slab='#C9BFAF',
      wall='#D4DAE3', part='#C7CEDA', corr='#E4DED3',
      rech='#E7E2F7', chef='#F6E6D0', page='#DCEAF7', reun='#E0EFE3', cafe='#F0DFC8', oll='#E9EAED')
    W,H=22,14
    # slab
    s.base.append(s.boxsvg(0,0,-0.4,W,H,0.4,T['slab_top'],shade(T['slab'],1.0),shade(T['slab'],0.85)))
    for (x,y,w,d,c) in [(0,0,8,6,T['rech']),(8,0,6,6,T['chef']),(14,0,8,6,T['page']),(0,6,22,2,T['corr']),(0,8,6,6,T['reun']),(6,8,8,6,T['cafe']),(14,8,8,6,T['oll'])]:
        s.floor(x,y,w,d,c,'#00000014')
    # corridor center stripe
    s.base.append(s.poly([(0.4,6.95,0),(21.6,6.95,0),(21.6,7.05,0),(0.4,7.05,0)],'#CFC6B8'))
    # exterior back walls
    wall_x(s,0,W,0,1.6,T['wall'],key=-10); wall_y(s,0,H,0,1.6,T['wall'],key=-10)
    for x0 in [1.0,5.6,15.2,19.4]:
        s.add(-9,s.poly([(x0,0.08,0.55),(x0+1.4,0.08,0.55),(x0+1.4,0.08,1.3),(x0,0.08,1.3)],'#BFE0F2','#9CC7DF'))
    for y0 in [9.2,11.6]:
        s.add(-9,s.poly([(0.08,y0,0.55),(0.08,y0+1.4,0.55),(0.08,y0+1.4,1.3),(0.08,y0,1.3)],'#BFE0F2','#9CC7DF'))
    # chef board on back wall
    s.add(-9,s.poly([(9.0,0.09,0.55),(12.8,0.09,0.55),(12.8,0.09,1.35),(9.0,0.09,1.35)],'#1F2937'))
    for i,(t,c) in enumerate([(0.9,'#22C55E'),(0.6,'#F59E0B'),(0.35,'#3B82F6')]):
        zz=1.15-i*0.2
        s.add(-8.9,s.poly([(9.3,0.1,zz),(9.3+3.2*t,0.1,zz),(9.3+3.2*t,0.1,zz+0.08),(9.3,0.1,zz+0.08)],c))
    # whiteboard recherche
    s.add(-9,s.poly([(2.6,0.09,0.6),(4.6,0.09,0.6),(4.6,0.09,1.3),(2.6,0.09,1.3)],'#FFFFFF','#CBD5E1'))
    # partitions
    wall_y(s,0,6,8,1.05,None,glass=True); wall_y(s,0,6,14,1.05,None,glass=True)
    wall_x(s,8,10.3,6,1.05,None,glass=True); wall_x(s,11.7,14,6,1.05,None,glass=True)
    for a,b in [(0,3.3),(4.7,8),(14,17.3),(18.7,22)]: wall_x(s,a,b,6,0.55,'#B9AEE6' if a<8 else '#A9C6E8')
    for a,b in [(0,2.3),(3.7,6),(14,17.3),(18.7,22)]: wall_x(s,a,b,8,0.55,'#B7D8BE' if a<6 else '#CDD0D6')
    for a,b in [(6,6.8),(13.2,14)]: wall_x(s,a,b,8,0.55,'#E0C49E')
    wall_y(s,8,14,6,0.55,'#C9B79A'); wall_y(s,8,14,14,0.55,'#CDD0D6')
    # front curbs
    B(s,0,H-0.1,0,W,0.1,0.12,'#BDB3A3',key=60); B(s,W-0.1,0,0,0.1,H,0.12,'#BDB3A3',key=60)
    # ---- Recherche (Antigravity)
    D=[(0.6,1.0,1.9,'quartz','Antigravity','travaille',0,1,'PRIX RAM · 7/10 sites'),(3.3,1.0,1.3,'aster','Claude','travaille',1,0,None),(5.9,1.0,1.3,'thorn','Claude','attend',2,2,None)]
    for (x,y,w,n,m,st,sk,hr,task) in D:
        ax=x+w/2; chair(s,ax,y); agent(s,ax,y,n,m,st,skin=sk,hair=hr,task=task); desk(s,x,y,screen=STATE[st][0],wide=w)
    bubble(s,5.9+0.65,1.0,'?','#D97706')
    for (x,y) in [(0.9,3.3),(3.3,3.3),(5.9,3.3)]:
        chair(s,x+0.65,y,c='#94A3B8'); desk(s,x,y,screen='#CBD5E1')
    B(s,0.12,4.6,0,0.35,1.2,1.0,'#9C7B5B')
    plant(s,7.5,0.5)
    # ---- Chef (Claude)
    chair(s,10.4,1.3); agent(s,10.4,1.3,'plume','Claude','travaille',skin=0,hair=3,task='Relecture R1 · prix GPU'); desk(s,9.5,1.3,screen='#2563EB',wide=1.8,wood='#B98A5A')
    B(s,11.3,3.6,0,1.6,0.9,0.4,'#B98A5A')
    for (cx,cy) in [(11.1,3.4),(13.1,4.2)]: B(s,cx-0.2,cy-0.2,0,0.4,0.4,0.3,'#7C6A58')
    plant(s,13.5,0.5); plant(s,8.6,4.6,0.9)
    # ---- Page (Codex)
    D=[(14.6,1.0,1.9,'cinder','Codex','attend',2,1,'Attend ta réponse'),(17.4,1.0,1.3,'rook','Codex','fini',0,4,None),(20.0,1.0,1.3,'egret','Claude','bloque',3,0,None)]
    for (x,y,w,n,m,st,sk,hr,task) in D:
        ax=x+w/2; chair(s,ax,y)
        if st=='fini':
            agent(s,ax,y-0.55,n,m,st,seat=False,skin=sk,hair=hr,pose='armsup',ldy=-14)
        elif st=='bloque':
            agent(s,ax,y,n,m,st,skin=sk,hair=hr,pose='headhand')
        else:
            agent(s,ax,y,n,m,st,skin=sk,hair=hr,task=task)
        desk(s,x,y,screen=STATE[st][0],wide=w)
    bubble(s,20.0+0.65,1.0,'!','#DC2626')
    for (x,y) in [(17.4,3.3),(20.0,3.3)]:
        chair(s,x+0.65,y,c='#94A3B8'); desk(s,x,y,screen='#CBD5E1')
    B(s,21.4,4.4,0,0.45,1.2,0.9,'#5B6B85')
    # ---- Réunion
    B(s,1.4,9.8,0,3.0,1.4,0.42,'#E8E1D5')
    for (cx,cy) in [(1.9,9.4),(2.9,9.4),(3.9,9.4),(1.9,11.6),(2.9,11.6),(3.9,11.6)]: B(s,cx-0.2,cy-0.2,0,0.4,0.4,0.3,'#64748B')
    s.add(-8,s.poly([(0.09,8.6,0.5),(0.09,8.6+0,1.3),(0.09,8.6,1.3),(0.09,8.6,0.5)],'#fff'))
    plant(s,5.4,13.3)
    # ---- Café / salon
    B(s,6.7,8.35,0,2.8,0.65,0.55,'#8A6345')
    B(s,7.0,8.45,0.55,0.45,0.4,0.45,'#1F2937'); B(s,8.2,8.45,0.55,0.35,0.35,0.25,'#E5E7EB')
    # sofa
    B(s,9.4,11.25,0,2.4,0.35,0.75,'#C2410C',key=9.4+11.25+0.2)
    B(s,9.4,11.6,0,2.4,0.8,0.32,'#EA580C',key=9.4+11.6+0.1)
    agent(s,10.6,11.95,'xenon','Claude','repos',skin=1,hair=1,ldx=0)
    B(s,9.9,12.8,0,1.4,0.7,0.25,'#B98A5A')
    for (cx,cy) in [(12.6,9.6)]:
        B(s,cx-0.45,cy-0.45,0,0.9,0.9,0.45,'#E8D5BC')
        for (dx,dy) in [(-0.8,0),(0,-0.8)]: B(s,cx+dx-0.18,cy+dy-0.18,0,0.36,0.36,0.32,'#475569')
    plant(s,6.6,13.3); plant(s,13.4,13.3)
    # ---- Ollama (pause)
    for (x,y,n,m,st,sk,hr) in [(14.8,9.2,'kimi','Kimi','repos',1,0),(17.4,9.2,'mist','GLM','bloque',2,0),(19.9,9.2,'maxi','MiniMax','attend',0,2),(14.8,11.6,None,None,None,0,0),(17.4,11.6,'spark','DeepSeek','repos',3,1)]:
        chair(s,x+0.65,y,c='#B4B9C2')
        if n: agent(s,x+0.65,y,n,m,st,skin=sk,hair=hr)
        desk(s,x,y,screen=STATE[st][0] if st else '#D1D5DB',wood='#D8DBE0')
    # signs
    sign(s,3.2,5.3,'PÔLE RECHERCHE','#6D4AD8','Antigravity')
    sign(s,10.4,5.3,'BUREAU DU CHEF','#C2611F','Claude')
    sign(s,21.0,5.0,'PÔLE PAGE','#344563','Codex')
    sign(s,3.0,13.0,'SALLE DE RÉUNION','#2F7D4A')
    sign(s,10.0,13.6,'CAFÉ · SALON','#8A5A32')
    sign(s,18.0,13.6,'PÔLE OLLAMA','#7B818C','Kimi · GLM · MiniMax · DeepSeek')
    return s

def hover_card(x,y):
    return f'''<g><rect x="{x}" y="{y}" width="248" height="118" rx="12" fill="#FFFFFF" stroke="#E5E7EB"/>
<rect x="{x}" y="{y}" width="248" height="5" rx="2" fill="#DC2626"/>
<text x="{x+16}" y="{y+28}" font-size="13.5" font-weight="800" fill="#111827">egret <tspan font-weight="500" fill="#6B7280">· Claude · Pôle Page</tspan></text>
<rect x="{x+16}" y="{y+38}" width="96" height="20" rx="10" fill="#FEE2E2"/><text x="{x+26}" y="{y+52}" font-size="11" font-weight="700" fill="#B91C1C">Bloqué · 12 min</text>
<text x="{x+16}" y="{y+76}" font-size="11.5" fill="#374151">Intégration data.js : 52 erreurs</text>
<rect x="{x+16}" y="{y+86}" width="124" height="22" rx="6" fill="#111827"/><text x="{x+28}" y="{y+101}" font-size="11" font-weight="700" fill="#fff">Ouvrir le terminal</text>
<text x="{x+152}" y="{y+101}" font-size="11" font-weight="700" fill="#6B7280">Voir la tâche</text></g>'''

if __name__=='__main__':
    s=sceneA()
    hx,hy=s.P(20.65,1.0,0.38)
    lead=f'<path d="M{hx+14} {hy-40}L1012 230" stroke="#DC2626" stroke-width="1.2" stroke-dasharray="3 3"/>'
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 700" width="1280" height="700" role="img" aria-label="Plateau unique : bureau du chef vitré au centre, pôles par équipe, couloir, café, salle de réunion" font-family="Inter, system-ui, sans-serif">{s.render()}{lead}{hover_card(1012,170)}</svg>'
    open('sceneA.svg','w').write(svg)
    print(len(svg))
