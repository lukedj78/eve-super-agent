"""Wireframe kit: Ramp light and Mercury dark, shadcn/ui-agent shapes. All helpers return HTML strings.
Global M = True while rendering the phone artboard (390x844); False for desktop (1440x900)."""
import html as _h, json as _json, os as _os
_ICONS=_json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'icons.json')))
def icon(name,s=16,c=None,x=''):
    """A Hugeicons glyph, the same one the app draws for this kit name (icons.json, from export_icons.mts)."""
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="flex:none;display:block;color:{c or 'currentColor'};{x}">{_ICONS[name]}</svg>'
LIGHT=dict(bg='#ffffff',card='#ffffff',pop='#ffffff',fg='#0c0a08',mu='#6d6c6b',bd='#d3d3d3',bm='#e5e7eb',sel='#f4f4f5',pri='#e4f222',prif='#0c0a08',ok='#116a33',warn='#87520a',err='#c8000a',info='#1d5fb8',vio='#6a3fc0',scrim='rgba(12,10,8,.45)')
DARK=dict(bg='#171721',card='#1e1e2a',pop='#272735',fg='#ededf3',mu='#c3c3cc',bd='#70707d',bm='#35354a',sel='#272735',pri='#e4f222',prif='#0c0a08',ok='#5fd08a',warn='#fbbf24',err='#ff6467',info='#8f9cff',vio='#b197fc',scrim='rgba(0,0,0,.6)')
C=dict(LIGHT); M=False; THEME='light'
FONT="font-family:'Inter',system-ui,-apple-system,sans-serif;"
MONO="font-family:'Geist Mono',ui-monospace,monospace;"
def render(fn,mobile,theme='light'):
    global M,THEME
    M=mobile;THEME=theme;C.clear();C.update(DARK if theme=='dark' else LIGHT)
    return fn(mobile)
def esc(s): return _h.escape(s)
# ---- layout
def col(inner,gap=12,x=''): return f'<div style="display:flex;flex-direction:column;gap:{gap}px;min-width:0;{x}">{inner}</div>'
def row(inner,gap=12,x=''): return f'<div style="display:flex;flex-direction:row;align-items:center;gap:{gap}px;min-width:0;{x}">{inner}</div>'
def spacer(): return '<div style="flex:1"></div>'
def grid(items,n=3,gap=16,mn=2):
    k=min(n,mn) if M else n
    k=1 if (M and n>=3 and mn==1) else k
    return f'<div style="display:grid;grid-template-columns:repeat({k},minmax(0,1fr));gap:{gap}px">{"".join(items)}</div>'
def wrap(inner,gap=8): return f'<div style="display:flex;flex-wrap:wrap;gap:{gap}px">{inner}</div>'
# ---- text
def T(txt,size=14,w=400,c=None,x=''): return f'<div style="font-size:{size}px;font-weight:{w};color:{c or C["fg"]};line-height:1.45;{x}">{txt}</div>'
_STATE_NOTE=('loading','empty','skeleton','no history','error','fails','failed')
def mu(txt,size=13,x=''):
    # A working note about another state ("Also: loading shows...") is not a state: those are drawn beside the page.
    if txt.startswith('Also:') and any(w in txt.lower() for w in _STATE_NOTE): return ''
    return T(txt,size,400,C['mu'],x)
def H1(txt): s=26 if M else 40; return f'<h1 style="margin:0;font-size:{s}px;font-weight:400;letter-spacing:-0.02em;line-height:1.1;color:{C["fg"]}">{txt}</h1>'
def H2(txt,s=20): return f'<h2 style="margin:0;font-size:{s}px;font-weight:400;letter-spacing:-0.01em;line-height:1.2;color:{C["fg"]}">{txt}</h2>'
def label(txt): return f'<div style="{MONO}font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:{C["mu"]}">{txt}</div>'
def code(txt): return f'<div style="{MONO}font-size:12px;line-height:1.55;background:{C["sel"]};border:1px solid {C["bm"]};border-radius:6px;padding:10px 12px;color:{C["fg"]};white-space:pre-wrap">{txt}</div>'
# ---- controls
def btn(txt,kind='sec',x='',full=False):
    st={'pri':f'background:{C["pri"]};color:{C["prif"]};border:1px solid {C["pri"]}','sec':f'background:transparent;color:{C["fg"]};border:1px solid {C["bd"]}','ghost':f'background:transparent;color:{C["fg"]};border:1px solid transparent','des':f'background:{C["err"]};color:#fff;border:1px solid {C["err"]}','dark':f'background:{C["fg"]};color:{C["bg"]};border:1px solid {C["fg"]}'}[kind]
    w='width:100%;' if full else ''
    return f'<div style="display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 16px;border-radius:6px;font-size:14px;font-weight:500;white-space:nowrap;box-sizing:border-box;{st};{w}{x}">{txt}</div>'
def field(lab,val='',ph=False,err=None,hint=None,x=''):
    c=C['mu'] if ph else C['fg']; bd=C['err'] if err else C['bd']
    return col((T(lab,13,500) if lab else '')+f'<div style="height:40px;border:1px solid {bd};border-radius:6px;background:{C["card"]};display:flex;align-items:center;padding:0 12px;font-size:14px;color:{c};box-sizing:border-box">{val}</div>'+(T(err,12,400,C['err']) if err else '')+(mu(hint,12) if hint else ''),6,x)
def area(lab,val,h=96): return col(T(lab,13,500)+f'<div style="min-height:{h}px;border:1px solid {C["bd"]};border-radius:6px;padding:10px 12px;font-size:14px;line-height:1.5;color:{C["fg"]};box-sizing:border-box">{val}</div>',6)
def select(lab,val): return field(lab,f'<span style="flex:1">{val}</span>{icon("chevron-down",16,C["mu"])}')
def check(txt,on=True): 
    b=f'background:{C["fg"]};color:{C["bg"]}' if on else f'border:1px solid {C["bd"]}'
    return row(f'<div style="width:18px;height:18px;border-radius:4px;{b};display:flex;align-items:center;justify-content:center;font-size:12px;flex:none">{icon("check",12) if on else ""}</div>'+T(txt,14),10)
def switch(on=True):
    b=C['fg'] if on else C['bd']; pos='right:3px' if on else 'left:3px'
    return f'<div style="position:relative;width:40px;height:24px;border-radius:12px;background:{b};flex:none"><div style="position:absolute;top:3px;{pos};width:18px;height:18px;border-radius:9px;background:{C["bg"]}"></div></div>'
def seg(items,active=0): return row(''.join(f'<div style="padding:7px 14px;border-radius:6px;font-size:13px;font-weight:500;background:{C["fg"] if i==active else "transparent"};color:{C["bg"] if i==active else C["mu"]}">{t}</div>' for i,t in enumerate(items)),2,f'background:{C["sel"]};border-radius:8px;padding:3px;align-self:flex-start;overflow:hidden')
def tabs(items,active=0): return row(''.join(f'<div style="padding:10px 4px;margin-right:12px;font-size:14px;font-weight:500;white-space:nowrap;color:{C["fg"] if i==active else C["mu"]};border-bottom:2px solid {C["fg"] if i==active else "transparent"}">{t}</div>' for i,t in enumerate(items)),0,f'border-bottom:1px solid {C["bm"]};overflow:hidden')
def chip(txt,s='mu'):
    c={'mu':C['mu'],'ok':C['ok'],'warn':C['warn'],'err':C['err'],'info':C['info'],'vio':C['vio']}[s]
    return f'<span style="display:inline-block;padding:2px 9px;border-radius:6px;font-size:12px;font-weight:500;border:1px solid {c};color:{c};white-space:nowrap">{txt}</span>'
def avatar(i,s=32): return f'<div style="width:{s}px;height:{s}px;border-radius:{s//2}px;background:{C["sel"]};border:1px solid {C["bm"]};color:{C["fg"]};font-size:{max(10,s//3)}px;font-weight:500;display:flex;align-items:center;justify-content:center;flex:none">{i}</div>'
def card(inner,pad=20,x=''): return f'<div style="background:{C["card"]};border:1px solid {C["bm"]};border-radius:12px;padding:{pad}px;box-sizing:border-box;min-width:0;{x}">{inner}</div>'
def banner(txt,s='info'):
    c={'info':C['info'],'ok':C['ok'],'warn':C['warn'],'err':C['err']}[s]
    return f'<div style="border:1px solid {c};border-radius:6px;padding:10px 12px;font-size:13px;color:{c};line-height:1.45">{txt}</div>'
def divider(): return f'<div style="height:1px;background:{C["bm"]};width:100%;flex:none"></div>'
def ph(txt,h=160,w='100%'): return f'<div style="width:{w};height:{h}px;border:1px dashed {C["bd"]};border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;color:{C["mu"]};{MONO}box-sizing:border-box;background:{C["sel"]};text-align:center;padding:8px">{txt}</div>'
def progress(p): return f'<div style="height:6px;border-radius:3px;background:{C["bm"]}"><div style="height:6px;width:{p}%;border-radius:3px;background:{C["fg"]}"></div></div>'
def kv(pairs): return col(''.join(row(mu(k,13,'width:130px;flex:none')+T(v,14),8,f'padding:9px 0;border-top:1px solid {C["bm"]}') for k,v in pairs),0)
def stat(lab,val,sub=''): return card(col(mu(lab,12)+T(val,28,400,None,'letter-spacing:-0.02em')+(mu(sub,12) if sub else ''),4),16)
def bars(vals,h=120): 
    m=max(vals); return row(''.join(f'<div style="flex:1;height:{int(h*v/m)}px;background:{C["fg"] if i==len(vals)-1 else C["bd"]};border-radius:3px"></div>' for i,v in enumerate(vals)),6,f'height:{h}px;align-items:flex-end')
def table(head,rows,widths=None,tail=None):
    """desktop: real table; phone: stacked cards (first column title, rest key: value)"""
    n=len(head); widths=widths or [1]*n
    if M:
        out=''
        for r in rows:
            body=''.join(row(mu(head[i],12,'width:96px;flex:none')+T(r[i],13),8) for i in range(1,min(n,4)))
            out+=card(col(T(r[0],14,500)+body,6),14)
        return col(out,10)
    def line(cells,hd=False):
        cs=''.join(f'<div style="flex:{w};min-width:0;font-size:{12 if hd else 14}px;font-weight:{500 if hd else 400};color:{C["mu"] if hd else C["fg"]}">{x}</div>' for x,w in zip(cells,widths))
        return f'<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;{"" if hd else "border-top:1px solid "+C["bm"]}">{cs}</div>'
    return card(line(head,True)+''.join(line(r) for r in rows),0,'overflow:hidden')
def listrow(title,sub='',right='',lead=''): return row((lead or '')+col(T(title,14,500)+(mu(sub,12) if sub else ''),2,'flex:1')+right,12,f'padding:12px 0;border-top:1px solid {C["bm"]}')
def lst(rows_): return col(''.join(rows_),0)
# ---- chat parts
def bubble(who,txt):
    if who=='u': return f'<div style="align-self:flex-end;max-width:{"88" if M else "70"}%;background:{C["sel"]};border:1px solid {C["bm"]};border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5;color:{C["fg"]}">{txt}</div>'
    return f'<div style="align-self:flex-start;max-width:{"96" if M else "78"}%;font-size:14px;line-height:1.6;color:{C["fg"]}">{txt}</div>'
def tool(name,state='done',detail=''):
    s={'done':('done','ok'),'run':('running','info'),'wait':('waiting for approval','warn'),'err':('failed','err')}[state]
    return card(row(f'<span style="{MONO}font-size:12px">{name}</span>'+(mu(detail,12) if detail else '')+spacer()+chip(*s),8),10,'')
def reasoning(txt='Thought for 4 seconds'): return row(icon('chevron-right',14,C['mu'])+mu(txt),6)
def evidence(items): return card(col(label('Evidence')+''.join(row(f'<span style="{MONO}font-size:11px;color:{C["mu"]}">[{i+1}]</span>'+T(t,13),8) for i,t in enumerate(items)),6),12)
def approval(sentence,ok='Approve and send',no='Reject',tag='waiting for approval',st='warn',extra=''):
    return card(col(row(label('Approval needed')+chip(tag,st),8)+T(sentence,14,400,C['mu'])+extra+row(btn(no,'sec')+btn(ok,'pri'),8),12),16,f'border-color:{C["bd"]}')
def composer(txt='Ask Eve anything',extra='',dim=False):
    attach=f'<div style="width:32px;height:32px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:{C["mu"]};flex:none">{icon("plus",16)}</div>'
    return card(row(attach+T(txt,14,400,C['mu'],'flex:1')+extra+btn('Send','pri','height:36px'+(';opacity:.45' if dim else '')),8),8,'border-radius:12px;flex:none')
def suggestions(items): return wrap(''.join(f'<div style="display:inline-flex;align-items:center;height:32px;padding:0 12px;border:1px solid {C["bd"]};border-radius:6px;font-size:13px;color:{C["fg"]};white-space:nowrap">{t}</div>' for t in items))
def toast(txt,s='err'): return f'<div style="position:absolute;{"left:16px;right:16px;bottom:96px" if M else "right:32px;bottom:32px;width:360px"};background:{C["pop"]};border:1px solid {C[s]};border-radius:8px;padding:12px 14px;font-size:13px;color:{C["fg"]};box-shadow:0 8px 24px rgba(0,0,0,.15)">{txt}</div>'
def otp(n=6,filled=0,err=False):
    return row(''.join(f'<div style="flex:1;max-width:52px;height:{48 if M else 56}px;border:1px solid {C["err"] if err else (C["fg"] if i==filled else C["bd"])};border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:22px;{MONO}">{"4" if i<filled else ""}</div>' for i in range(n)),8)
def skel(w='100%',h=14,r=6):
    w=f'{w}px' if isinstance(w,(int,float)) else w
    return f'<div style="width:{w};height:{h}px;border-radius:{r}px;background:{C["bm"]};flex:none"></div>'
def empty(title,body,action=None,ic='circle-dashed'):
    g=ic if ic.startswith('<') else icon(ic,20)
    return col(f'<div style="width:44px;height:44px;border:1px solid {C["bd"]};border-radius:22px;display:flex;align-items:center;justify-content:center;color:{C["mu"]}">{g}</div>'+T(title,18,500)+mu(body,14,'max-width:380px;text-align:center')+(btn(action,'pri') if action else ''),12,'align-items:center;text-align:center;padding:40px 16px')
# ---- frames
NAVS=[('Chat',['Chat','Voice','Browser']),('Work',['Tasks','Files','Code','Factory','Runs','Watches']),('Knowledge',['Documents','Wiki','Memory','Skills','Library']),('Settings',['Profile','Integrations','Security']),('Admin',['Members','Capabilities','Providers','Audit'])]
# Each entry's Hugeicons glyph, by the app's kit names (icons.json).
NAV_ICON={'Chat':'message-square','Voice':'mic','Browser':'globe','Tasks':'square-check','Files':'folder','Code':'code','Factory':'factory','Runs':'play','Watches':'bell','Documents':'file-text','Wiki':'wiki','Sources':'book','Memory':'brain','Skills':'wrench','Library':'library','Profile':'user','Integrations':'plug','Security':'shield-check','Members':'users','Capabilities':'sliders-horizontal','Providers':'server','Audit':'history'}
def _tag(sid,route):
    return f'<div style="position:absolute;right:10px;bottom:6px;{MONO}font-size:10px;color:{C["mu"]};opacity:.8;z-index:5">{sid} · {route}</div>' if sid else ''
def _sbbg(): return '#f5f5f5' if THEME=='light' else '#202029'  # foreground at 4% on the page, as the app's inset rail
def trigger(): return f'<div style="width:32px;height:32px;border-radius:6px;display:flex;align-items:center;justify-content:center;flex:none;color:{C["mu"]}">{icon("panel-left",16)}</div>'
# Sidebar geometry (DESIGN.md, Shell dell'app): icons at 24px from the window, labels at 48px, group labels at 24px.
SB_W=256
"""Same boxes as the vendored Sidebar (inset): the rail is 8px in from the window, header, groups and footer pad 8px,
rows pad 8px. So icons sit at 24px from the window, texts at 48px, group labels at 24px (DESIGN.md, Shell)."""
_ROWPAD='padding:0 8px;box-sizing:border-box;flex:none'
def _group_of(active):
    for g,its in NAVS:
        if active in its: return g
    return ''
def _navitem(i,active):
    on=i==active
    st=f'background:{C["card"]};box-shadow:inset 0 0 0 1px {C["bm"]};color:{C["fg"]};font-weight:500' if on else f'color:{C["fg"]}'
    return row(icon(NAV_ICON.get(i,'circle'),16,C['fg'] if on else C['mu'])+f'<span>{i}</span>',8,f'height:32px;{_ROWPAD};border-radius:6px;font-size:14px;{st}')
def _glabel(t): return f'<div style="height:32px;{_ROWPAD};display:flex;align-items:center;font-size:12px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:{C["mu"]}">{t}</div>'
def _group(title,rows): return f'<div style="padding:8px;display:flex;flex-direction:column;gap:2px;flex:none">{_glabel(title)}{rows}</div>'
def account(full=True):
    av=f'<div style="width:24px;height:24px;margin:0 -4px;border-radius:12px;background:{C["sel"]};border:1px solid {C["bm"]};font-size:10px;font-weight:500;display:flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box">MR</div>'
    if not full: return av
    return row(av+col(T('Maya Rossi',13,500,None,'line-height:1.3')+mu('maya@example.com',12,'line-height:1.3'),0,'flex:1')+icon('chevrons-up-down',16,C['mu']),8,f'height:48px;{_ROWPAD};border-radius:6px')
def side(active,collapsed=False,chats=None,sheet=False,chat=None):
    """shadcn Sidebar, variant inset: tinted rail, the page is an inset card beside it; collapses to a 52px rail of
    36px squares. Groups scroll between the header (brand) and the footer (user menu); a fade marks the cut."""
    bg=C['card'] if sheet else _sbbg()
    if collapsed:
        sq=lambda inner,st='': f'<div style="width:36px;height:36px;border-radius:6px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;flex:none;{st}">{inner}</div>'
        items=''.join(sq(icon(NAV_ICON.get(i,"circle"),16),("background:"+C["card"]+";box-shadow:inset 0 0 0 1px "+C["bm"]+";color:"+C["fg"]) if i==active else "color:"+C["mu"]) for _,its in NAVS for i in its[:2])
        return f'<div style="width:52px;flex:none;padding:16px 8px;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;align-items:center;background:{bg}">{sq(icon("sparkles",16))}<div style="height:14px;flex:none"></div>{items}<div style="flex:1"></div>{sq(account(False))}</div>'
    gs=[_group(grp,''.join(_navitem(i,active) for i in items)) for grp,items in NAVS]
    if chats:  # phone sheet: the recent chats follow the Chat group (DESIGN.md, Shell)
        on=lambda c: c==chat
        gs.insert(1,_group('Chats',''.join(row(f'<span style="flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">{c}</span>',8,f'height:32px;{_ROWPAD};border-radius:6px;font-size:14px;color:{C["fg"]};'+(f'background:{C["card"]};box-shadow:inset 0 0 0 1px {C["bm"]};font-weight:500' if on(c) else '')) for c in chats)))
    groups=''.join(gs)
    fade=f'<div style="position:absolute;left:0;right:0;bottom:0;height:40px;background:linear-gradient(to bottom,transparent,{bg})"></div>'
    logo=f'<div style="padding:8px;flex:none">{row(icon("sparkles",16)+T("Eve",16,500),8,f"height:48px;{_ROWPAD}")}</div>'
    content=f'<div style="position:relative;flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:8px">{groups}{fade}</div>'
    foot=f'<div style="padding:8px;flex:none">{account()}</div>'
    shell='width:288px;padding:0;box-shadow:0 8px 32px rgba(0,0,0,.18)' if sheet else f'width:{SB_W}px;padding:0 8px'
    return f'<div style="{shell};flex:none;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;background:{bg};color:{C["fg"]}">{logo}{content}{foot}</div>'
def crumbs(active,title):
    g=_group_of(active)
    parts=([g] if g and g!=title else [])+([active] if active!=title and active!=g else [])
    out=''.join(mu(p,14)+icon('chevron-right',14,C['mu']) for p in parts)
    return row(out+T(title,14,500,None,'overflow:hidden;white-space:nowrap;text-overflow:ellipsis'),6,'min-width:0;flex:1')
def topbar(active,title,actions=''):
    sep=f'<div style="width:1px;height:16px;background:{C["bm"]};flex:none"></div>'
    return row(trigger()+sep+crumbs(active,title)+actions,12,f'height:56px;padding:0 16px;flex:none;box-sizing:border-box')
def pagehead(title,desc=''):
    s=28 if M else 40
    return col(f'<h1 style="margin:0;font-size:{s}px;font-weight:400;letter-spacing:-0.02em;line-height:1.1;color:{C["fg"]}">{title}</h1>'+(mu(desc,14) if desc else ''),6,'flex:none')
# Chat screens: no page header, the conversation title is the breadcrumb's last item; a 768px column.
CONVO={'B1','B2','B3','B4','B14'}
def app(active,title,body,actions='',aside='',sid='',route='',foot='',collapsed=False):
    convo=sid in CONVO
    if VARIANT: body,aside=_variant(sid,title,body,aside,convo)
    if M:
        menu=f'<div style="width:44px;height:44px;margin-left:-6px;border-radius:6px;display:flex;align-items:center;justify-content:center;flex:none">{icon("menu",20)}</div>'
        top=row(menu+T(title,16,500,None,'flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis')+actions,8,f'height:56px;padding:0 16px;border-bottom:1px solid {C["bm"]};flex:none;box-sizing:border-box')
        head='' if convo else pagehead(title)
        return f'<div style="position:relative;width:390px;height:844px;display:flex;flex-direction:column;background:{C["bg"]};overflow:hidden;{FONT}color:{C["fg"]}">{top}<div style="flex:1;min-height:0;padding:16px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;gap:14px">{head}{body}</div>{foot}{_tag(sid,route)}</div>'
    main=(f'<div style="flex:1;min-height:0;width:100%;max-width:768px;margin:0 auto;padding:8px 24px 24px;box-sizing:border-box;display:flex;flex-direction:column;gap:20px">{body}</div>' if convo
          else f'<div style="flex:1;min-height:0;padding:8px 32px 24px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;gap:20px">{pagehead(title)}{body}</div>')
    inset=f'<div style="flex:1;min-width:0;margin:8px 8px 8px 0;display:flex;background:{C["bg"]};border:1px solid {C["bm"]};border-radius:12px;overflow:hidden">{aside}<div style="flex:1;min-width:0;display:flex;flex-direction:column">{topbar(active,title,actions)}{main}{foot}</div></div>'
    return f'<div style="position:relative;width:1440px;height:900px;display:flex;background:{_sbbg()};overflow:hidden;{FONT}color:{C["fg"]}">{side(active,collapsed)}{inset}{_tag(sid,route)}</div>'
def center(inner,sid='',route='',w=420):
    if M: return f'<div style="position:relative;width:390px;height:844px;display:flex;align-items:center;justify-content:center;background:{C["bg"]};padding:16px;box-sizing:border-box;{FONT}color:{C["fg"]}"><div style="width:100%">{inner}</div>{_tag(sid,route)}</div>'
    return f'<div style="position:relative;width:1440px;height:900px;display:flex;align-items:center;justify-content:center;background:{C["bg"]};{FONT}color:{C["fg"]}"><div style="width:{w}px">{inner}</div>{_tag(sid,route)}</div>'
def overlay(base,dlg,sid='',route=''):
    d=f'<div style="position:absolute;inset:0;background:{C["scrim"]};display:flex;align-items:{"flex-end" if M else "center"};justify-content:center;padding:{0 if M else 0}px"><div style="width:{"100%" if M else "460px"};background:{C["pop"]};border:1px solid {C["bm"]};border-radius:{"12px 12px 0 0" if M else "12px"};padding:20px;box-sizing:border-box;color:{C["fg"]}">{dlg}</div></div>'
    return base.replace('</div>'+_tag(sid,route),d+'</div>'+_tag(sid,route),1) if False else base[:-6]+d+'</div>'
def authcard(inner): return col(inner,16,f'background:{C["card"]};border:{"0" if M else "1px solid "+C["bm"]};border-radius:12px;padding:{"8px 0" if M else "32px"};box-sizing:border-box')
# ---- channel mocks
def chanframe(kind,title,body,sid='',route=''):
    """Message surfaces: a framed window with a title bar, same size as other artboards"""
    w,h=(390,844) if M else (1440,900)
    inner_w='100%' if M else '760px'
    bar=row(T(title,14,500)+spacer()+label(kind),8,f'height:48px;padding:0 16px;border-bottom:1px solid {C["bm"]};box-sizing:border-box;flex:none')
    win=f'<div style="width:{inner_w};height:{"100%" if M else "780px"};border:{"0" if M else "1px solid "+C["bm"]};border-radius:{0 if M else 12}px;display:flex;flex-direction:column;overflow:hidden;background:{C["card"]}">{bar}<div style="flex:1;min-height:0;padding:16px;display:flex;flex-direction:column;gap:14px;overflow:hidden;box-sizing:border-box">{body}</div></div>'
    return f'<div style="position:relative;width:{w}px;height:{h}px;display:flex;align-items:center;justify-content:center;background:{C["sel"] if not M else C["bg"]};{FONT}color:{C["fg"]}">{win}{_tag(sid,route)}</div>'
def msg(who,time,body,av=None,bot=False):
    return row(avatar(av or who[:2].upper())+col(row(T(who,14,500)+(chip('app') if bot else '')+mu(time,12),8)+body,4,'flex:1'),10,'align-items:flex-start')
def buttons(*bs): return row(''.join(bs),8,'flex-wrap:wrap')

def with_theme(theme,fn):
    """Render fn() with the other theme (to show a dark panel inside a light artboard, or the reverse)."""
    global THEME
    saved=dict(C);st=THEME
    C.clear();C.update(DARK if theme=='dark' else LIGHT);THEME=theme
    try: return fn()
    finally: C.clear();C.update(saved);THEME=st

SPLASH='hub'
def _splash_svg(w,h):
    """Neutral, configurable image slot (final image still to be decided)."""
    return f'<div style="position:absolute;inset:0;background:#1e1e2a"></div><div style="position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);border:1px dashed #5a5a6a;border-radius:12px;padding:14px 20px;font-size:12px;color:#9a9aab;font-family:Geist Mono,monospace">splash image slot</div>'
def splash(h=None):
    """Generative splash (own artwork, no third-party image): ink panel, bars and arcs, one neon accent."""
    if M:
        return f'<div style="position:relative;height:{h or 168}px;background:#0c0a08;overflow:hidden;flex:none;color:#fff">{_splash_svg(390,168)}<div style="position:absolute;left:20px;top:18px;font-size:20px;font-weight:500;letter-spacing:-0.02em">Eve</div><div style="position:absolute;left:20px;bottom:16px;font-size:15px;line-height:1.3;max-width:240px">An agent for your team, with approvals you control.</div></div>'
    return f'<div style="position:relative;width:50%;flex:none;background:#0c0a08;overflow:hidden;color:#fff">{_splash_svg(720,900)}<div style="position:absolute;left:48px;top:40px;font-size:24px;font-weight:500;letter-spacing:-0.02em">Eve</div><div style="position:absolute;left:48px;bottom:56px;max-width:420px"><div style="font-size:36px;line-height:1.1;letter-spacing:-0.02em">An agent for your team, with approvals you control.</div><div style="font-size:14px;color:#c3c3cc;margin-top:12px">Chat, memory and tools that ask before they act.</div></div></div>'
def split(inner,sid='',route='',w=400):
    """Access pages: splash on the left, form on the right (phone: splash band on top, form below)."""
    if M:
        return f'<div style="position:relative;width:390px;height:844px;display:flex;flex-direction:column;background:{C["bg"]};{FONT}color:{C["fg"]};overflow:hidden">{splash()}<div style="flex:1;min-height:0;padding:20px 20px 16px;box-sizing:border-box;overflow:hidden">{inner}</div>{_tag(sid,route)}</div>'
    return f'<div style="position:relative;width:1440px;height:900px;display:flex;background:{C["bg"]};{FONT}color:{C["fg"]}">{splash()}<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="width:{w}px">{inner}</div></div>{_tag(sid,route)}</div>'

# ---- chat list column (DESIGN.md, Elenco delle chat)
CHATS=[('Q3 launch plan','Today'),('Customer email draft','Yesterday'),('Metrics definitions','Mon'),('Invoice reconciliation','Last week')]
def chatlist(state='normal',active=None,menu=None):
    """288px column: New chat, the CHATS label, rows flush with the button. state: normal, loading, empty, error."""
    head=btn('New chat','sec',full=True)+f'<div style="height:32px;padding:0 8px;display:flex;align-items:center;font-size:12px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:{C["mu"]}">Chats</div>'
    if state=='loading':
        rows=''.join(col(skel(w,14)+skel('30%',10),6,'padding:10px 8px') for w in ('80%','65%','72%','55%'))
    elif state=='empty':
        rows=mu('No chats yet',13,'padding:4px 8px')
    elif state=='error':
        rows=row(mu('Could not load your chats.',13)+T('Try again',13,500,None,'text-decoration:underline'),6,'padding:4px 8px;flex-wrap:wrap')
    else:
        def r(t,d):
            on=t==active
            st=f'background:{C["card"]};box-shadow:inset 0 0 0 1px {C["bm"]};' if on else ''
            tail=icon('more-horizontal',16,C['mu']) if menu==t else ''
            return row(col(T(t,14,500 if on else 400,None,'overflow:hidden;white-space:nowrap;text-overflow:ellipsis')+mu(d,12),2,'flex:1;min-width:0')+tail,8,f'padding:8px;border-radius:6px;{st}')
        rows=''.join(r(t,d) for t,d in CHATS)
    return f'<div data-chatlist style="width:288px;flex:none;border-right:1px solid {C["bm"]};padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:8px">{head}{col(rows,2)}</div>'

# ---- states drawn beside each page (states.py): loading, empty, error
VARIANT=None
from states import KIND, EMPTY, ASIDE_EMPTY, ERROR
def _skel_body(kind):
    if kind=='home':
        return col(skel('45%',28)+skel('60%',14),10,'margin-top:24px')+row(skel(200,32)+skel(180,32)+('' if M else skel(150,32)),8,'flex-wrap:wrap')+'<div style="flex:1"></div>'+composer(dim=True)
    if kind=='chat':
        return col(f'<div style="align-self:flex-end;width:55%">{skel("100%",44,12)}</div>'+skel('90%')+skel('75%')+skel('100%',48,12)+skel('60%')+f'<div style="align-self:flex-end;width:40%;margin-top:12px">{skel("100%",44,12)}</div>'+skel('85%'),12,'flex:1')+composer(dim=True)
    if kind=='table':
        rows=''.join(row(skel('40%')+spacer()+skel('12%')+skel('10%')+('' if M else skel('12%')),16,f'padding:14px 16px;border-top:1px solid {C["bm"]}') for _ in range(6))
        return row(skel('100%',40)+('' if M else skel(160,40)),8)+card(row(skel('20%',12)+spacer()+skel('10%',12),16,'padding:14px 16px')+rows,0,'overflow:hidden')
    if kind=='cards':
        return grid([card(col(skel('55%',16)+skel('90%')+skel('70%')+skel(80,22,6),10),16) for _ in range(6)],3,16,1)
    if kind=='list':
        return card(col(''.join(row(skel(32,32,16)+col(skel('55%')+skel('35%',10),6,'flex:1')+skel(64,28),12,f'padding:12px 0;border-top:1px solid {C["bm"]}' if i else 'padding:12px 0') for i in range(5)),0),16)
    if kind=='form':
        return card(col(''.join(col(skel('25%',12)+skel('100%',40),8) for _ in range(4))+skel(120,36),18),20,'max-width:640px')
    if kind=='graph':
        return skel('100%',640 if not M else 560,12)
    return col(skel('35%',20)+skel('90%')+skel('80%')+skel('100%',220,12)+skel('70%')+skel('60%'),12)  # detail
def _empty_body(sid):
    t,b,a,i=EMPTY[sid]
    return f'<div style="flex:1;display:flex;align-items:center;justify-content:center">{empty(t,b,a,i)}</div>'
def _error_body(title,sid=''):
    if sid in ERROR:
        t,l,a=ERROR[sid]
        box=col(f'<div style="width:44px;height:44px;border-radius:6px;background:{C["sel"]};display:flex;align-items:center;justify-content:center;color:{C["mu"]}">{icon("link",22)}</div>'+T(t,18,500)+mu(l,14,'max-width:380px;text-align:center')+btn(a,'pri'),12,'align-items:center;text-align:center')
        return f'<div style="flex:1;display:flex;align-items:center;justify-content:center">{box}</div>'
    box=col(f'<div style="width:44px;height:44px;border-radius:6px;background:{C["sel"]};display:flex;align-items:center;justify-content:center;color:{C["err"]}">{icon("circle-alert",22)}</div>'
            +T(f'Could not load {title[0].lower()+title[1:]}',18,500)+mu('Your work is saved. Try again, or share reference err_8f31c2 with your admin.',14,'max-width:380px;text-align:center')
            +row(btn('Try again','pri')+btn('Report','sec'),8),12,'align-items:center;text-align:center')
    return f'<div style="flex:1;display:flex;align-items:center;justify-content:center">{box}</div>'
def _convo_error():
    return col(bubble('u','Draft a reply to the customer asking for a refund.')+alert('err','Eve could not answer','The connection dropped before the reply. Your message is kept.',btn('Try again','sec','height:32px')),14,'flex:1')+composer()
def alert(tone,title,body,action=''):
    c=C[tone]
    return row(icon('circle-alert' if tone=='err' else 'info',16,c,'margin-top:2px')+col(T(title,14,500)+mu(body,13),2,'flex:1')+action,10,f'align-items:flex-start;border:1px solid {C["bm"]};border-radius:8px;padding:12px 14px;background:{C["card"]}')
def _variant(sid,title,body,aside,convo):
    kind=KIND.get(sid,'detail')
    if VARIANT=='loading':
        return f'<div aria-busy="true" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:16px">{_skel_body(kind)}</div>',(chatlist('loading') if 'data-chatlist' in aside else aside)
    if VARIANT=='empty':
        if sid in ASIDE_EMPTY: return body,(chatlist('empty') if 'data-chatlist' in aside else aside)
        return _empty_body(sid),aside
    if VARIANT=='error':
        if sid in ERROR: return _error_body(title,sid),aside
        if convo: return _convo_error(),aside
        return _error_body(title),aside
    return body,aside
