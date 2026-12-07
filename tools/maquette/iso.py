import math
STATE = {
 'travaille': ('#2563EB','Travaille'),
 'attend':    ('#D97706','Attend'),
 'repos':     ('#64748B','Repos'),
 'fini':      ('#16A34A','Fini'),
 'bloque':    ('#DC2626','Bloqué'),
}
MODEL = {'Claude':'#E0773F','Codex':'#3E4C6E','Antigravity':'#8B5CF6','Kimi':'#0F9F9F','GLM':'#7C9A2E','MiniMax':'#D4A017','DeepSeek':'#4F5BD5','Ollama':'#9CA3AF'}
FAMILY_NOTE = {'Claude':'capuche + lunettes rondes','Codex':'casque audio','Antigravity':'orbe en lévitation','Kimi':'bonnet à pompon','GLM':'chignon + écharpe','MiniMax':'lunettes de visée sur le front','DeepSeek':'casquette'}
def accessory(model,hx,hy,body):
    d=shade(body,0.72)
    if model=='Claude':
        back=f'<path d="M{hx-13} {hy+12}C{hx-16} {hy-6} {hx-8} {hy-16} {hx} {hy-16}S{hx+16} {hy-6} {hx+13} {hy+12}z" fill="{d}"/>'
        front=f'<g fill="none" stroke="#1F2937" stroke-width="1.3"><circle cx="{hx-4}" cy="{hy+1.5}" r="3.4"/><circle cx="{hx+4}" cy="{hy+1.5}" r="3.4"/><path d="M{hx-0.6} {hy+1.5}h1.2"/></g>'
        return back,front
    if model=='Codex':
        return '',f'<path d="M{hx-11.5} {hy}a11.5 11.5 0 0 1 23 0" fill="none" stroke="#111827" stroke-width="2.4"/><rect x="{hx-14}" y="{hy-3}" width="5" height="9" rx="2" fill="#111827"/><rect x="{hx+9}" y="{hy-3}" width="5" height="9" rx="2" fill="#111827"/>'
    if model=='Antigravity':
        return '',f'<ellipse cx="{hx}" cy="{hy-17}" rx="9" ry="3" fill="none" stroke="#C4B5FD" stroke-width="2"/><circle cx="{hx+10}" cy="{hy-22}" r="3.2" fill="#A78BFA"/>'
    if model=='Kimi':
        return '',f'<path d="M{hx-11} {hy-1}a11 11 0 0 1 22 0z" fill="{body}"/><rect x="{hx-11.5}" y="{hy-3}" width="23" height="4" rx="2" fill="{d}"/><circle cx="{hx}" cy="{hy-13}" r="3.6" fill="#F8FAFC"/>'
    if model=='GLM':
        return f'<circle cx="{hx}" cy="{hy-13}" r="5" fill="#3B2A20"/>',f'<path d="M{hx-9} {hy+9}q9 5 18 0v4q-9 5 -18 0z" fill="#F59E0B"/>'
    if model=='MiniMax':
        return '',f'<rect x="{hx-10}" y="{hy-7}" width="20" height="5.5" rx="2.5" fill="#111827"/><rect x="{hx-8}" y="{hy-6}" width="7" height="3.5" rx="1.5" fill="#FDE68A"/><rect x="{hx+1}" y="{hy-6}" width="7" height="3.5" rx="1.5" fill="#FDE68A"/>'
    if model=='DeepSeek':
        return '',f'<path d="M{hx-10.5} {hy-2}a10.5 10.5 0 0 1 21 0z" fill="{body}"/><path d="M{hx+4} {hy-3}h11a2 2 0 0 1 0 3.5h-11z" fill="{d}"/>'
    return '',''

SKIN = ['#F1C7A1','#E2A982','#C68B5E','#8D5A3B']
CREATURES=False
HAIR = ['#3B2A20','#1F2937','#7C4A2D','#D6B370','#111827']

def icon(state, x, y, s=1.0, col='#fff'):
    # small stroke icons centered at x,y, ~10px
    k=s
    if state=='travaille':  # keyboard
        return f'<g stroke="{col}" stroke-width="1.4" fill="none" stroke-linecap="round"><rect x="{x-5*k}" y="{y-3.5*k}" width="{10*k}" height="{7*k}" rx="1.2"/><path d="M{x-3*k} {y-1*k}h0M{x} {y-1*k}h0M{x+3*k} {y-1*k}h0M{x-2.5*k} {y+1.6*k}h{5*k}"/></g>'
    if state=='attend':  # hourglass
        return f'<g stroke="{col}" stroke-width="1.4" fill="none" stroke-linejoin="round"><path d="M{x-3.5*k} {y-4.5*k}h{7*k}M{x-3.5*k} {y+4.5*k}h{7*k}M{x-2.8*k} {y-4.5*k}L{x+2.8*k} {y+4.5*k}M{x+2.8*k} {y-4.5*k}L{x-2.8*k} {y+4.5*k}"/></g>'
    if state=='repos':  # cup
        return f'<g stroke="{col}" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M{x-4.5*k} {y-2*k}h{7*k}v{3*k}a{3.5*k} {3*k} 0 0 1 -{7*k} 0z"/><path d="M{x+2.5*k} {y-1*k}h1.2a1.4 1.4 0 0 1 0 2.8h-1.2"/><path d="M{x-2*k} {y-4.5*k}v1M{x} {y-5*k}v1.5"/></g>'
    if state=='fini':  # check
        return f'<path d="M{x-4*k} {y}l{2.8*k} {2.8*k}l{5.2*k} -{5.6*k}" stroke="{col}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    if state=='bloque':  # x
        return f'<path d="M{x-3.5*k} {y-3.5*k}l{7*k} {7*k}M{x+3.5*k} {y-3.5*k}l-{7*k} {7*k}" stroke="{col}" stroke-width="1.8" stroke-linecap="round"/>'
    return ''

class Iso:
    def __init__(s, ox, oy, tw=56, th=28, zh=28):
        s.ox,s.oy,s.tw,s.th,s.zh=ox,oy,tw,th,zh
        s.items=[]   # (key, svg)
        s.over=[]    # labels on top
        s.base=[]
    def P(s,x,y,z=0):
        return (round(s.ox+(x-y)*s.tw/2,1), round(s.oy+(x+y)*s.th/2-z*s.zh,1))
    def pts(s,ps): return ' '.join(f'{a},{b}' for a,b in ps)
    def poly(s,ps,fill,stroke=None,op=None,sw=1):
        st=f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"' if stroke else ''
        o=f' fill-opacity="{op}"' if op is not None else ''
        return f'<polygon points="{s.pts([s.P(*p) for p in ps])}" fill="{fill}"{o}{st}/>'
    def floor(s,x,y,w,d,fill,stroke=None,z=0,to='base'):
        g=s.poly([(x,y,z),(x+w,y,z),(x+w,y+d,z),(x,y+d,z)],fill,stroke,sw=1)
        (s.base if to=='base' else s.items).append(g if to=='base' else (x+y,g))
    def boxsvg(s,x,y,z,w,d,h,top,left,right,op=None,stroke=None):
        out=s.poly([(x,y+d,z),(x+w,y+d,z),(x+w,y+d,z+h),(x,y+d,z+h)],left,stroke,op)
        out+=s.poly([(x+w,y,z),(x+w,y+d,z),(x+w,y+d,z+h),(x+w,y,z+h)],right,stroke,op)
        out+=s.poly([(x,y,z+h),(x+w,y,z+h),(x+w,y+d,z+h),(x,y+d,z+h)],top,stroke,op)
        return out
    def box(s,x,y,z,w,d,h,top,left,right,key=None,op=None,stroke=None):
        s.items.append(((x+w+y+d) if key is None else key, s.boxsvg(x,y,z,w,d,h,top,left,right,op,stroke),(x,y,x+w,y+d)))
    def add(s,key,svg,bb=None): s.items.append((key,svg,bb))
    def render(s):
        its=[it if len(it)==3 else (it[0],it[1],None) for it in s.items]
        fixed=[it for it in its if it[2] is None or it[0]<0]
        rest=[it for it in its if not(it[2] is None or it[0]<0)]
        n=len(rest); E=1e-6
        def before(a,b):
            A=a[2];Bb=b[2]
            if A[2]<=Bb[0]+E and not Bb[3]<=A[1]+E: return True
            if A[3]<=Bb[1]+E and not Bb[2]<=A[0]+E: return True
            return False
        indeg=[0]*n; adj=[[] for _ in range(n)]
        for i in range(n):
            for j in range(n):
                if i!=j and before(rest[i],rest[j]) and not before(rest[j],rest[i]):
                    adj[i].append(j); indeg[j]+=1
        import heapq
        h=[(rest[i][0],i) for i in range(n) if indeg[i]==0]; heapq.heapify(h); out=[]; seen=set()
        while len(out)<n:
            if not h:
                k=min((rest[i][0],i) for i in range(n) if i not in seen); indeg[k[1]]=0; h=[k]
            _,i=heapq.heappop(h)
            if i in seen: continue
            seen.add(i); out.append(i)
            for j in adj[i]:
                indeg[j]-=1
                if indeg[j]<=0 and j not in seen: heapq.heappush(h,(rest[j][0],j))
        fixed.sort(key=lambda t:t[0])
        return ''.join(s.base)+''.join(v for k,v,_ in fixed)+''.join(rest[i][1] for i in out)+''.join(s.over)

def shade(hexc,f):
    h=hexc.lstrip('#'); r,g,b=(int(h[i:i+2],16) for i in (0,2,4))
    if f<1: r,g,b=(int(c*f) for c in (r,g,b))
    else: r,g,b=(int(c+(255-c)*(f-1)) for c in (r,g,b))
    return f'#{r:02x}{g:02x}{b:02x}'

def B(s,x,y,z,w,d,h,c,key=None,op=None):
    s.box(x,y,z,w,d,h,shade(c,1.12),shade(c,0.86),shade(c,0.72),key=key,op=op)

def wall_x(s,x1,x2,y,h,c,glass=False,key=None):
    if glass:
        s.box(x1,y-0.04,0,x2-x1,0.08,h,'#ffffff','#bfe3f5','#a9d6ee',key=key,op=0.45,stroke='#7fb7d6')
    else:
        B(s,x1,y-0.07,0,x2-x1,0.14,h,c,key=key)
def wall_y(s,y1,y2,x,h,c,glass=False,key=None):
    if glass:
        s.box(x-0.04,y1,0,0.08,y2-y1,h,'#ffffff','#bfe3f5','#a9d6ee',key=key,op=0.45,stroke='#7fb7d6')
    else:
        B(s,x-0.07,y1,0,0.14,y2-y1,h,c,key=key)

def plant(s,x,y,sz=1.0,dark=False):
    B(s,x-0.18*sz,y-0.18*sz,0,0.36*sz,0.36*sz,0.35*sz,'#B7774A' if not dark else '#8A5A3A')
    cx,cy=s.P(x,y,0.35*sz+0.45*sz)
    r=11*sz
    g=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#2F9E5B"/><circle cx="{cx-5*sz}" cy="{cy-4*sz}" r="{r*0.6}" fill="#43B86E"/><circle cx="{cx+5*sz}" cy="{cy+1*sz}" r="{r*0.5}" fill="#258A4C"/>'
    s.add(x+y+0.3,g,(x-0.18*sz,y-0.18*sz,x+0.18*sz,y+0.18*sz))

def agent(s,x,y,name,model,state,seat=True,skin=0,hair=0,label=True,ldx=0,ldy=0,pose=None,dark=False,task=None):
    sc,_=STATE[state]
    z=0.38 if seat else 0
    fx,fy=s.P(x,y,0)
    cx,cy=s.P(x,y,z)
    body=MODEL[model]
    g=f'<ellipse cx="{fx}" cy="{fy}" rx="17" ry="8.5" fill="{sc}" fill-opacity="0.22" stroke="{sc}" stroke-width="2.2"/>'
    if CREATURES:
        from creature import creature
        if not seat: cy-=6
        g+=creature(model,cx,cy,pose)
        hx,hy=cx,cy-35
        s.add(x+y-0.05,g,(x-0.15,y-0.15,x+0.15,y+0.15))
        if label: _label(s,name,model,state,hx,hy,ldx,ldy,dark,task)
        return
    if not seat:
        # legs
        g+=f'<rect x="{cx-7}" y="{cy-14}" width="5.5" height="14" rx="2.5" fill="#2B3445"/><rect x="{cx+1.5}" y="{cy-14}" width="5.5" height="14" rx="2.5" fill="#2B3445"/>'
        cy-=12
    g+=f'<rect x="{cx-11}" y="{cy-25}" width="22" height="25" rx="9" fill="{body}"/>'
    g+=f'<rect x="{cx-11}" y="{cy-25}" width="22" height="9" rx="4.5" fill="{shade(body,1.18)}" fill-opacity="0.6"/>'
    if pose=='armsup':
        g+=f'<rect x="{cx-17}" y="{cy-42}" width="6" height="20" rx="3" fill="{body}" transform="rotate(-18 {cx-14} {cy-24})"/><rect x="{cx+11}" y="{cy-42}" width="6" height="20" rx="3" fill="{body}" transform="rotate(18 {cx+14} {cy-24})"/>'
    if pose=='headhand':
        g+=f'<rect x="{cx+8}" y="{cy-44}" width="6" height="22" rx="3" fill="{body}" transform="rotate(-25 {cx+11} {cy-22})"/>'
    hx,hy=cx,cy-35
    back,front=accessory(model,hx,hy,body)
    g=g.replace('<!--B-->','')
    g+=back
    g+=f'<circle cx="{hx}" cy="{hy}" r="10.5" fill="{SKIN[skin%4]}"/>'
    g+=f'<path d="M{hx-10.5} {hy-1}a10.5 10.5 0 0 1 21 0c-3 -3 -6 -4.5 -10.5 -4.5s-7.5 1.5 -10.5 4.5z" fill="{HAIR[hair%5]}"/>'
    g+=f'<circle cx="{hx-3.6}" cy="{hy+1.5}" r="1.4" fill="#1F2937"/><circle cx="{hx+3.6}" cy="{hy+1.5}" r="1.4" fill="#1F2937"/>'
    g+=front
    s.add(x+y-0.05,g,(x-0.15,y-0.15,x+0.15,y+0.15))
    if label: _label(s,name,model,state,hx,hy,ldx,ldy,dark,task)

def _label(s,name,model,state,hx,hy,ldx,ldy,dark,task):
        sc,_=STATE[state]
        lx,ly=hx+ldx,hy-30+ldy
        txt=f'{name}'
        w=len(name)*7.4+36
        bg='#FFFFFF' if not dark else '#1E2633'
        fg='#111827' if not dark else '#F3F4F6'
        mg='#6B7280' if not dark else '#9AA4B2'
        bd='#E5E7EB' if not dark else '#334155'
        out=''
        if ldx or ldy:
            out+=f'<path d="M{hx} {hy-12}L{lx} {ly+11}" stroke="{mg}" stroke-width="1" stroke-opacity="0.7"/>'
        out+=f'<g><rect x="{lx-w/2}" y="{ly-11}" width="{w}" height="22" rx="11" fill="{bg}" stroke="{bd}"/>'
        out+=f'<circle cx="{lx-w/2+11}" cy="{ly}" r="8" fill="{sc}"/>'+icon(state,lx-w/2+11,ly,0.85)
        out+=f'<text x="{lx-w/2+24}" y="{ly+4}" font-size="11.5" font-weight="700" fill="{fg}">{name}</text></g>'
        if task:
            tw=len(task)*5.9+16
            out+=f'<g><rect x="{lx-tw/2}" y="{ly-36}" width="{tw}" height="19" rx="5" fill="{sc}"/><text x="{lx}" y="{ly-23}" font-size="10.5" font-weight="600" fill="#fff" text-anchor="middle">{task}</text></g>'
        s.over.append(out)

def desk(s,x,y,dark=False,screen='#2563EB',wide=1.3,wood=None):
    # agent sits at (x+wide/2, y) behind desk at y+0.35
    c=wood or ('#D9B98C' if not dark else '#7A6A55')
    B(s,x,y+0.32,0,wide,0.62,0.42,c)
    # laptop: base + lid (lid back faces viewer)
    lx=x+wide/2-0.3
    B(s,lx,y+0.48,0.42,0.6,0.38,0.03,'#CBD5E1' if not dark else '#64748B')
    s.box(lx,y+0.46,0.42,0.6,0.05,0.34,shade('#94A3B8',1.1),'#94A3B8','#7C8798',key=x+wide+y+0.94+0.01)
    # screen glow line
    p1=s.P(lx+0.05,y+0.51,0.75); p2=s.P(lx+0.55,y+0.51,0.75)
    s.add(x+wide+y+0.96,bb=(lx,y+0.46,lx+0.6,y+0.51),svg=f'<path d="M{p1[0]} {p1[1]}L{p2[0]} {p2[1]}" stroke="{screen}" stroke-width="2.5" stroke-linecap="round"/>')

def chair(s,x,y,dark=False,c='#475569'):
    k=x+y-0.3
    B(s,x-0.25,y-0.3,0,0.5,0.5,0.3,c,key=k)
    B(s,x-0.25,y-0.42,0.3,0.5,0.1,0.5,c,key=k+0.01)

def sign(s,x,y,text,color,sub=None,dark=False,z=0):
    px,py=s.P(x,y,z)
    w=len(text)*7.6+28+(len(sub)*6.2+10 if sub else 0)
    out=f'<g><rect x="{px-w/2}" y="{py-13}" width="{w}" height="26" rx="6" fill="{color}"/>'
    out+=f'<text x="{px-w/2+12}" y="{py+4.5}" font-size="12.5" font-weight="800" letter-spacing="0.6" fill="#fff">{text}'
    if sub: out+=f'<tspan font-weight="500" fill-opacity="0.85" letter-spacing="0"> · {sub}</tspan>'
    out+='</text></g>'
    s.over.append(out)
