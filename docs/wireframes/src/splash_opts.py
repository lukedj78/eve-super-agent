"""Four agent-themed flat splash illustrations (own artwork, Ramp palette: ink, white, neon yellow)."""
INK='#0c0a08';Y='#e4f222';W='#f4f4f5';G='#35354a';M='#8a8a96'
def opt_network(w,h):
    # agent network: nodes and links, one active yellow node, small approval gate
    pts=[(.18,.30),(.42,.18),(.70,.26),(.28,.56),(.55,.50),(.80,.58),(.40,.80),(.68,.82)]
    links=[(0,1),(1,2),(0,3),(1,4),(2,4),(2,5),(3,4),(4,5),(3,6),(4,6),(4,7),(5,7)]
    s=f'<rect width="{w}" height="{h}" fill="{INK}"/>'
    P=[(x*w,y*h) for x,y in pts]
    for a,b in links: s+=f'<line x1="{P[a][0]:.0f}" y1="{P[a][1]:.0f}" x2="{P[b][0]:.0f}" y2="{P[b][1]:.0f}" stroke="{G}" stroke-width="2"/>'
    for a,b in ((1,4),(4,5)): s+=f'<line x1="{P[a][0]:.0f}" y1="{P[a][1]:.0f}" x2="{P[b][0]:.0f}" y2="{P[b][1]:.0f}" stroke="{Y}" stroke-width="3"/>'
    r=min(w,h)*0.045
    for i,(x,y) in enumerate(P):
        if i==4: s+=f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r*1.8:.0f}" fill="{Y}"/><circle cx="{x:.0f}" cy="{y:.0f}" r="{r*0.7:.0f}" fill="{INK}"/>'
        else: s+=f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}" fill="{W}"/>'
    return s
def opt_flow(w,h):
    # workflow: request card -> agent -> tools -> approval -> done
    s=f'<rect width="{w}" height="{h}" fill="{INK}"/>'
    cw,ch=w*.34,h*.13
    rows=[(.10,.14,'Ask','#f4f4f5',INK),(.34,.30,'Agent',Y,INK),(.10,.50,'Tools',W,INK),(.40,.66,'Approve','#35354a','#f4f4f5'),(.14,.82,'Done',W,INK)]
    for i,(x,y,t,f,c) in enumerate(rows):
        X,Yy=x*w,y*h
        if i<len(rows)-1:
            nx,ny=rows[i+1][0]*w,rows[i+1][1]*h
            s+=f'<path d="M{X+cw/2:.0f} {Yy+ch:.0f} V{(Yy+ch+ny)/2:.0f} H{nx+cw/2:.0f} V{ny:.0f}" fill="none" stroke="{G}" stroke-width="3"/>'
        s+=f'<rect x="{X:.0f}" y="{Yy:.0f}" width="{cw:.0f}" height="{ch:.0f}" rx="{ch/2:.0f}" fill="{f}"/><text x="{X+cw/2:.0f}" y="{Yy+ch/2+6:.0f}" text-anchor="middle" font-family="Inter,sans-serif" font-size="{max(13,h*0.022):.0f}" font-weight="500" fill="{c}">{t}</text>'
    return s
def opt_orb(w,h):
    # stylised assistant orb with eyes, a person circle beside it, shared speech bubbles
    cx,cy=w*.5,h*.44; R=min(w,h)*.26
    s=f'<rect width="{w}" height="{h}" fill="{INK}"/>'
    s+=f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="{R:.0f}" fill="{Y}"/>'
    s+=f'<rect x="{cx-R*.42:.0f}" y="{cy-R*.18:.0f}" width="{R*.2:.0f}" height="{R*.42:.0f}" rx="{R*.1:.0f}" fill="{INK}"/><rect x="{cx+R*.22:.0f}" y="{cy-R*.18:.0f}" width="{R*.2:.0f}" height="{R*.42:.0f}" rx="{R*.1:.0f}" fill="{INK}"/>'
    px,py=w*.22,h*.78; pr=R*.32
    s+=f'<circle cx="{px:.0f}" cy="{py-pr*.6:.0f}" r="{pr*.55:.0f}" fill="{W}"/><path d="M{px-pr:.0f} {py+pr*.8:.0f} a{pr:.0f} {pr:.0f} 0 0 1 {pr*2:.0f} 0 z" fill="{W}"/>'
    s+=f'<rect x="{w*.34:.0f}" y="{h*.76:.0f}" width="{w*.46:.0f}" height="{h*.07:.0f}" rx="{h*.035:.0f}" fill="{G}"/><rect x="{w*.34:.0f}" y="{h*.86:.0f}" width="{w*.3:.0f}" height="{h*.07:.0f}" rx="{h*.035:.0f}" fill="{W}"/>'
    s+=f'<circle cx="{w*.82:.0f}" cy="{h*.16:.0f}" r="{R*.12:.0f}" fill="{W}"/><circle cx="{w*.16:.0f}" cy="{h*.2:.0f}" r="{R*.08:.0f}" fill="{G}"/>'
    return s
def opt_hub(w,h):
    # hub: central agent with tool tiles around (mail, calendar, code, chat, files, web)
    cx,cy=w*.5,h*.45; R=min(w,h)*.2
    s=f'<rect width="{w}" height="{h}" fill="{INK}"/>'
    import math
    tiles=['M','C','{}','#','F','W']
    tr=min(w,h)*.075
    for i,t in enumerate(tiles):
        a=-math.pi/2+i*2*math.pi/6; d=min(w,h)*.33
        x,y=cx+d*math.cos(a),cy+d*math.sin(a)
        s+=f'<line x1="{cx:.0f}" y1="{cy:.0f}" x2="{x:.0f}" y2="{y:.0f}" stroke="{G}" stroke-width="3"/>'
        s+=f'<rect x="{x-tr:.0f}" y="{y-tr:.0f}" width="{tr*2:.0f}" height="{tr*2:.0f}" rx="{tr*.35:.0f}" fill="{W}"/><text x="{x:.0f}" y="{y+6:.0f}" text-anchor="middle" font-family="Inter,sans-serif" font-size="{max(14,tr*.55):.0f}" font-weight="500" fill="{INK}">{t}</text>'
    s+=f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="{R:.0f}" fill="{Y}"/><text x="{cx:.0f}" y="{cy+R*.18:.0f}" text-anchor="middle" font-family="Inter,sans-serif" font-size="{R*.55:.0f}" font-weight="500" fill="{INK}">Eve</text>'
    return s
OPTS={'network':opt_network,'flow':opt_flow,'orb':opt_orb,'hub':opt_hub}
