from iso import shade
CMODEL = {'Claude':'#FF7A2F','Codex':'#5A6FD6','Antigravity':'#B45CFF','Kimi':'#12C2B0','GLM':'#6CC417','MiniMax':'#FFC21A','DeepSeek':'#5B5BFF','Ollama':'#A0A7B4'}
CNOTE = {'Claude':'chien','Codex':'robot','Antigravity':'extraterrestre en lévitation','Kimi':'chat','GLM':'champignon','MiniMax':'abeille','DeepSeek':'pingouin'}
CPACK = {'Claude':'Kenney Cube Pets ou Quaternius Animated Animals (chien)','Codex':'Quaternius Animated LowPoly Robot (14 anims, dont assis)','Antigravity':'Quaternius Ultimate Monsters (alien)','Kimi':'Kenney Cube Pets ou Quaternius Animated Animals (chat)','GLM':'Quaternius Ultimate Monsters / Cute Monsters (champignon)','MiniMax':'Quaternius Ultimate Monsters / Cute Monsters (abeille)','DeepSeek':'Quaternius Cute Monsters (pingouin)'}
def eyes(x,y,dx=4.2,r=2.6,col='#141414'):
    return (f'<circle cx="{x-dx}" cy="{y}" r="{r}" fill="{col}"/><circle cx="{x+dx}" cy="{y}" r="{r}" fill="{col}"/>'
            f'<circle cx="{x-dx+0.9}" cy="{y-0.9}" r="{r*0.38}" fill="#fff"/><circle cx="{x+dx+0.9}" cy="{y-0.9}" r="{r*0.38}" fill="#fff"/>')
def blush(x,y,dx=7):
    return f'<ellipse cx="{x-dx}" cy="{y}" rx="2.6" ry="1.5" fill="#FF6B8A" fill-opacity="0.55"/><ellipse cx="{x+dx}" cy="{y}" rx="2.6" ry="1.5" fill="#FF6B8A" fill-opacity="0.55"/>'
def smile(x,y,w=4,col='#141414'):
    return f'<path d="M{x-w} {y}q{w} {w*0.8} {w*2} 0" fill="none" stroke="{col}" stroke-width="1.5" stroke-linecap="round"/>'
def arms(cx,cy,c,pose):
    if pose=='armsup':
        return (f'<rect x="{cx-18}" y="{cy-40}" width="6.5" height="19" rx="3.2" fill="{c}" transform="rotate(-20 {cx-15} {cy-22})"/>'
                f'<rect x="{cx+11.5}" y="{cy-40}" width="6.5" height="19" rx="3.2" fill="{c}" transform="rotate(20 {cx+15} {cy-22})"/>')
    if pose=='headhand':
        return f'<rect x="{cx+8}" y="{cy-46}" width="6.5" height="22" rx="3.2" fill="{c}" transform="rotate(-28 {cx+11} {cy-24})"/><path d="M{cx-15} {cy-46}q-3 4 0 6q3 -2 0 -6z" fill="#7DD3FC"/>'
    return ''

def dog(cx,cy,hx,hy,c,d,l,pose):
    g=f'<path d="M{cx+10} {cy-6}c10 -2 12 -12 7 -17c0 6 -4 9 -9 10z" fill="{c}"/>'
    g+=f'<rect x="{cx-11}" y="{cy-22}" width="22" height="22" rx="9" fill="{c}"/><ellipse cx="{cx}" cy="{cy-9}" rx="6.5" ry="8" fill="#FFF7ED"/>'
    g+=arms(cx,cy,c,pose)
    g+=f'<path d="M{hx-12} {hy-3}l1 -13l9 7z" fill="{c}"/><path d="M{hx+12} {hy-3}l-1 -13l-9 7z" fill="{c}"/><path d="M{hx-10.5} {hy-5}l0.6 -7l4.5 4z" fill="{d}"/><path d="M{hx+10.5} {hy-5}l-0.6 -7l-4.5 4z" fill="{d}"/>'
    g+=f'<ellipse cx="{hx}" cy="{hy}" rx="13" ry="11.5" fill="{c}"/><ellipse cx="{hx}" cy="{hy+5}" rx="7.5" ry="5.5" fill="#FFF7ED"/>'
    g+=eyes(hx,hy-1.5,4.8,2.7)+f'<ellipse cx="{hx}" cy="{hy+3.2}" rx="2.4" ry="1.7" fill="#141414"/><path d="M{hx} {hy+4.8}v1.5M{hx-2.5} {hy+6.5}q2.5 2 5 0" stroke="#141414" stroke-width="1.2" fill="none" stroke-linecap="round"/><ellipse cx="{hx+1.5}" cy="{hy+8.6}" rx="1.6" ry="1.9" fill="#FF6B8A"/>'+blush(hx,hy+3,9)
    return g
def alien(cx,cy,c,d,l,pose):
    fy=cy-10
    g=f'<ellipse cx="{cx}" cy="{cy+1}" rx="10" ry="3" fill="{c}" fill-opacity="0.25"/>'
    g+=f'<ellipse cx="{cx}" cy="{fy+2}" rx="15" ry="5" fill="#94A3B8"/><ellipse cx="{cx}" cy="{fy}" rx="15" ry="4" fill="#CBD5E1"/><circle cx="{cx-8}" cy="{fy+3}" r="1.3" fill="#FDE047"/><circle cx="{cx}" cy="{fy+4.5}" r="1.3" fill="#22D3EE"/><circle cx="{cx+8}" cy="{fy+3}" r="1.3" fill="#F472B6"/>'
    g+=f'<rect x="{cx-8}" y="{fy-17}" width="16" height="16" rx="7" fill="{c}"/>'
    if pose=='armsup': g+=f'<path d="M{cx-8} {fy-12}l-7 -8M{cx+8} {fy-12}l7 -8" stroke="{c}" stroke-width="3.5" stroke-linecap="round"/>'
    elif pose=='headhand': g+=f'<path d="M{cx+8} {fy-12}q8 -6 2 -16" stroke="{c}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M{cx-17} {fy-36}q-3 4 0 6q3 -2 0 -6z" fill="#7DD3FC"/>'
    else: g+=f'<path d="M{cx-8} {fy-9}l-5 5M{cx+8} {fy-9}l5 5" stroke="{c}" stroke-width="3.5" stroke-linecap="round"/>'
    hy=fy-28
    g+=f'<path d="M{cx-5} {hy-11}l-4 -8M{cx+5} {hy-11}l4 -8" stroke="{d}" stroke-width="1.8"/><circle cx="{cx-9}" cy="{hy-19}" r="2.6" fill="#FDE047"/><circle cx="{cx+9}" cy="{hy-19}" r="2.6" fill="#FDE047"/>'
    g+=f'<ellipse cx="{cx}" cy="{hy}" rx="14" ry="12" fill="{c}"/><ellipse cx="{cx-3}" cy="{hy-6}" rx="6" ry="2.5" fill="{l}" fill-opacity="0.6"/>'
    g+=f'<ellipse cx="{cx-5}" cy="{hy+1}" rx="4" ry="5" fill="#141414"/><ellipse cx="{cx+5}" cy="{hy+1}" rx="4" ry="5" fill="#141414"/><circle cx="{cx-4}" cy="{hy-1}" r="1.5" fill="#fff"/><circle cx="{cx+6}" cy="{hy-1}" r="1.5" fill="#fff"/>'+smile(cx-2,hy+7,2)+blush(cx,hy+5,10)
    return g
def mushroom(cx,cy,hx,hy,c,d,l,pose):
    g=f'<rect x="{cx-10}" y="{cy-24}" width="20" height="24" rx="8" fill="#FFF1DC"/>'
    g+=arms(cx,cy,'#FFF1DC',pose)
    g+=eyes(cx,cy-15,4.2,2.5)+smile(cx-2.5,cy-10,2.5)+blush(cx,cy-11,7.5)
    g+=f'<path d="M{cx-19} {cy-24}q0 -20 19 -20q19 0 19 20q-19 6 -38 0z" fill="{c}"/>'
    g+=f'<circle cx="{cx-9}" cy="{cy-33}" r="3.4" fill="#FEFCE8"/><circle cx="{cx+6}" cy="{cy-37}" r="2.6" fill="#FEFCE8"/><circle cx="{cx+11}" cy="{cy-28}" r="2.2" fill="#FEFCE8"/><circle cx="{cx-1}" cy="{cy-27}" r="1.8" fill="#FEFCE8"/>'
    return g
def penguin(cx,cy,hx,hy,c,d,l,pose):
    g=f'<ellipse cx="{cx-6}" cy="{cy}" rx="5" ry="2.5" fill="#F59E0B"/><ellipse cx="{cx+6}" cy="{cy}" rx="5" ry="2.5" fill="#F59E0B"/>'
    g+=f'<path d="M{cx-13} {cy-2}v-26a13 13 0 0 1 26 0v26z" fill="{c}"/><path d="M{cx-8.5} {cy-2}v-20a8.5 9 0 0 1 17 0v20z" fill="#F8FAFC"/>'
    if pose=='armsup': g+=f'<path d="M{cx-13} {cy-18}l-8 -12M{cx+13} {cy-18}l8 -12" stroke="{c}" stroke-width="5" stroke-linecap="round"/>'
    elif pose=='headhand': g+=f'<path d="M{cx+13} {cy-18}q8 -10 -1 -20" stroke="{c}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M{cx-17} {cy-44}q-3 4 0 6q3 -2 0 -6z" fill="#7DD3FC"/>'
    else: g+=f'<path d="M{cx-13} {cy-18}q-6 6 -4 12M{cx+13} {cy-18}q6 6 4 12" stroke="{c}" stroke-width="5" fill="none" stroke-linecap="round"/>'
    g+=f'<path d="M{cx-9} {cy-33}q4 -5 9 -1q5 -4 9 1q-1 6 -9 6q-8 0 -9 -6z" fill="#F8FAFC"/>'
    g+=eyes(cx,cy-32,4.4,2.5)+f'<path d="M{cx-3} {cy-28}h6l-3 3.5z" fill="#F59E0B"/>'+blush(cx,cy-27,8)
    return g

def creature(model,cx,cy,pose=None):
    c=CMODEL.get(model,'#A0A7B4'); d=shade(c,0.75); l=shade(c,1.35)
    g=''
    hx,hy=cx,cy-31
    if model=='Claude': return dog(cx,cy,hx,hy,c,d,l,pose)
    if model=='Antigravity': return alien(cx,cy,c,d,l,pose)
    if model=='GLM': return mushroom(cx,cy,hx,hy,c,d,l,pose)
    if model=='DeepSeek': return penguin(cx,cy,hx,hy,c,d,l,pose)
    if model=='Claude_old':  # renard
        g+=f'<path d="M{cx+10} {cy-4}c14 -2 18 -16 10 -24c-2 8 -8 12 -14 12z" fill="{c}"/><path d="M{cx+20} {cy-28}c4 4 3 9 0 12c-1 -5 -3 -8 0 -12z" fill="#FFF7ED"/>'
        g+=f'<rect x="{cx-11}" y="{cy-22}" width="22" height="22" rx="9" fill="{c}"/><ellipse cx="{cx}" cy="{cy-9}" rx="6.5" ry="8" fill="#FFF7ED"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<path d="M{hx-11} {hy-4}l-2 -14l10 7z" fill="{c}"/><path d="M{hx+11} {hy-4}l2 -14l-10 7z" fill="{c}"/><path d="M{hx-10} {hy-6}l-1 -8l5 4z" fill="#3B1E0E"/><path d="M{hx+10} {hy-6}l1 -8l-5 4z" fill="#3B1E0E"/>'
        g+=f'<circle cx="{hx}" cy="{hy}" r="12" fill="{c}"/><path d="M{hx-12} {hy+1}q12 14 24 0q-4 9 -12 9q-8 0 -12 -9z" fill="#FFF7ED"/>'
        g+=eyes(hx,hy-1)+f'<ellipse cx="{hx}" cy="{hy+5}" rx="2.2" ry="1.6" fill="#141414"/>'+blush(hx,hy+4,8)
    elif model=='Codex':  # robot
        g+=f'<rect x="{cx-11}" y="{cy-22}" width="22" height="22" rx="5" fill="{c}"/><rect x="{cx-6}" y="{cy-16}" width="12" height="7" rx="2" fill="{d}"/><circle cx="{cx-2.5}" cy="{cy-12.5}" r="1.4" fill="#34D399"/><circle cx="{cx+2.5}" cy="{cy-12.5}" r="1.4" fill="#F87171"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<path d="M{hx} {hy-13}v-6" stroke="{d}" stroke-width="2"/><circle cx="{hx}" cy="{hy-20}" r="3" fill="#FF4D6D"/>'
        g+=f'<rect x="{hx-13}" y="{hy-12}" width="26" height="23" rx="6" fill="{l}"/><rect x="{hx-10}" y="{hy-8.5}" width="20" height="15" rx="4" fill="#0B1020"/>'
        g+=f'<rect x="{hx-7}" y="{hy-4.5}" width="4.5" height="5" rx="2" fill="#22D3EE"/><rect x="{hx+2.5}" y="{hy-4.5}" width="4.5" height="5" rx="2" fill="#22D3EE"/><path d="M{hx-3} {hy+3}q3 2.5 6 0" stroke="#22D3EE" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
        g+=f'<rect x="{hx-15.5}" y="{hy-4}" width="3" height="7" rx="1.2" fill="{d}"/><rect x="{hx+12.5}" y="{hy-4}" width="3" height="7" rx="1.2" fill="{d}"/>'
    elif model=='Antigravity':  # méduse flottante
        fy=cy-8
        g+=f'<ellipse cx="{cx}" cy="{cy+2}" rx="9" ry="3" fill="{c}" fill-opacity="0.25"/>'
        for i,ox in enumerate([-8,-3,2,7]):
            g+=f'<path d="M{cx+ox} {fy-14}q{-3 if i%2 else 3} 6 0 11q{3 if i%2 else -3} 5 0 9" stroke="{c}" stroke-width="3" fill="none" stroke-linecap="round"/>'
        g+=f'<path d="M{cx-15} {fy-14}a15 15 0 0 1 30 0q-3 4 -7.5 0q-3.5 4 -7.5 0q-4 4 -7.5 0q-4 4 -7.5 0z" fill="{c}"/><path d="M{cx-9} {fy-24}a10 7 0 0 1 9 -5" stroke="{l}" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
        g+=eyes(cx,fy-17,4.6,2.8)+smile(cx-2,fy-12,2)+blush(cx,fy-14,9)
        g+=f'<path d="M{cx+18} {fy-28}l1.2 3l3 1.2l-3 1.2l-1.2 3l-1.2 -3l-3 -1.2l3 -1.2z" fill="#FDE68A"/><path d="M{cx-19} {fy-6}l0.9 2.2l2.2 0.9l-2.2 0.9l-0.9 2.2l-0.9 -2.2l-2.2 -0.9l2.2 -0.9z" fill="#F0ABFC"/>'
        if pose=='armsup': g+=f'<path d="M{cx-14} {fy-18}l-6 -8M{cx+14} {fy-18}l6 -8" stroke="{c}" stroke-width="3" stroke-linecap="round"/>'
        if pose=='headhand': g+=f'<path d="M{cx+15} {fy-20}q4 -8 -4 -12" stroke="{c}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M{cx-17} {fy-26}q-3 4 0 6q3 -2 0 -6z" fill="#7DD3FC"/>'
        return g
    elif model=='Kimi':  # chat
        g+=f'<path d="M{cx-10} {cy-3}c-12 2 -16 -12 -8 -18" stroke="{c}" stroke-width="4" fill="none" stroke-linecap="round"/>'
        g+=f'<rect x="{cx-11}" y="{cy-22}" width="22" height="22" rx="10" fill="{c}"/><ellipse cx="{cx}" cy="{cy-9}" rx="6" ry="7" fill="{l}"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<path d="M{hx-12} {hy-3}l1 -14l9 8z" fill="{c}"/><path d="M{hx+12} {hy-3}l-1 -14l-9 8z" fill="{c}"/><path d="M{hx-10} {hy-6}l0.5 -7l4 4z" fill="#FFB4C6"/><path d="M{hx+10} {hy-6}l-0.5 -7l-4 4z" fill="#FFB4C6"/>'
        g+=f'<ellipse cx="{hx}" cy="{hy}" rx="13" ry="11.5" fill="{c}"/>'+eyes(hx,hy-1,4.6,2.7)
        g+=f'<path d="M{hx-1.5} {hy+3.5}h3l-1.5 1.6z" fill="#FF6B8A"/><path d="M{hx-3} {hy+6}q1.5 1.5 3 0q1.5 1.5 3 0" fill="none" stroke="#141414" stroke-width="1.2" stroke-linecap="round"/>'
        g+=f'<path d="M{hx-7} {hy+4}h-8M{hx-7} {hy+6.5}l-7 2M{hx+7} {hy+4}h8M{hx+7} {hy+6.5}l7 2" stroke="#0F5F57" stroke-width="0.9" stroke-linecap="round"/>'
    elif model=='GLM':  # grenouille
        g+=f'<rect x="{cx-12}" y="{cy-21}" width="24" height="21" rx="10" fill="{c}"/><ellipse cx="{cx}" cy="{cy-8}" rx="8" ry="7" fill="#E9FCC8"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<ellipse cx="{hx}" cy="{hy+2}" rx="15" ry="10" fill="{c}"/><circle cx="{hx-7.5}" cy="{hy-7}" r="6.5" fill="{c}"/><circle cx="{hx+7.5}" cy="{hy-7}" r="6.5" fill="{c}"/>'
        g+=f'<circle cx="{hx-7.5}" cy="{hy-7.5}" r="4.4" fill="#fff"/><circle cx="{hx+7.5}" cy="{hy-7.5}" r="4.4" fill="#fff"/>'+eyes(hx,hy-7,7.5,2.5)
        g+=f'<path d="M{hx-8} {hy+3}q8 7 16 0" fill="none" stroke="#1B3A06" stroke-width="1.6" stroke-linecap="round"/>'+blush(hx,hy+2,10)
    elif model=='MiniMax':  # abeille
        g+=f'<ellipse cx="{cx-9}" cy="{cy-24}" rx="7" ry="10" fill="#E0F2FE" fill-opacity="0.85" stroke="#93C5FD" transform="rotate(-25 {cx-9} {cy-24})"/><ellipse cx="{cx+9}" cy="{cy-24}" rx="7" ry="10" fill="#E0F2FE" fill-opacity="0.85" stroke="#93C5FD" transform="rotate(25 {cx+9} {cy-24})"/>'
        g+=f'<rect x="{cx-12}" y="{cy-22}" width="24" height="22" rx="11" fill="{c}"/><rect x="{cx-12}" y="{cy-15}" width="24" height="4" fill="#1F1300"/><rect x="{cx-11}" y="{cy-7}" width="22" height="4" fill="#1F1300"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<path d="M{hx-4} {hy-10}q-3 -8 -7 -9M{hx+4} {hy-10}q3 -8 7 -9" stroke="#1F1300" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="{hx-11}" cy="{hy-19}" r="2.2" fill="#1F1300"/><circle cx="{hx+11}" cy="{hy-19}" r="2.2" fill="#1F1300"/>'
        g+=f'<circle cx="{hx}" cy="{hy}" r="11.5" fill="{c}"/>'+eyes(hx,hy-1)+smile(hx-2.5,hy+4,2.5)+blush(hx,hy+3,8)
    elif model=='DeepSeek':  # pieuvre
        for ox in [-11,-4,4,11]:
            g+=f'<path d="M{cx+ox} {cy-12}q{ox*0.4} 8 {ox*0.2+3} 12q-2 1 -4 -1" stroke="{c}" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
        g+=arms(cx,cy,c,pose)
        g+=f'<path d="M{hx-14} {hy+16}v-14a14 14 0 0 1 28 0v14z" fill="{c}"/><circle cx="{hx+7}" cy="{hy-8}" r="2" fill="{l}"/><circle cx="{hx-6}" cy="{hy-10}" r="1.4" fill="{l}"/>'
        g+=eyes(hx,hy+1,5,3)+smile(hx-2.5,hy+7,2.5,'#E0E7FF' if False else '#141414')+blush(hx,hy+5,9)
    else:
        g+=f'<rect x="{cx-11}" y="{cy-22}" width="22" height="22" rx="9" fill="{c}"/><circle cx="{hx}" cy="{hy}" r="11" fill="{c}"/>'+eyes(hx,hy)
    return g
