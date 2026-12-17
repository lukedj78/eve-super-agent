# ================= N: Knowledge platform (US-22) =================
import random
from kit import *
from reg import scr

AREA = 'Knowledge platform'


def folders(active='Policies'):
    items = [('Policies', 12), ('Product', 31), ('Sales', 18), ('Support', 24), ('Uploads', 7)]
    rows = ''.join(row(icon('folder', 16, C['fg'] if n == active else C['mu']) + T(n, 14, 500 if n == active else 400, None, 'flex:1') + mu(str(c), 12), 8,
                       f'height:32px;padding:0 8px;border-radius:6px;{"background:"+C["card"]+";box-shadow:inset 0 0 0 1px "+C["bm"] if n == active else ""}') for n, c in items)
    return f'<div style="width:240px;flex:none;border-right:1px solid {C["bm"]};padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:2px">{label("Folders")}<div style="height:6px"></div>{rows}</div>'


def doc_state(s):
    return {'ready': chip('ready', 'ok'), 'indexing': chip('indexing', 'info'), 'failed': chip('failed', 'err'), 'queued': chip('queued')}[s]


DOCS = [['Refund policy v4.pdf', 'Policies', 'ready', 'Today', 'Workspace'],
        ['Shipping terms.docx', 'Policies', 'indexing', 'Today', 'Workspace'],
        ['Returns FAQ.md', 'Support', 'ready', 'Yesterday', 'Support team'],
        ['Price list 2027.xlsx', 'Sales', 'failed', 'Mon', 'Sales team'],
        ['Warranty.pdf', 'Policies', 'queued', 'Mon', 'Workspace']]


@scr('N1', 'Documents', AREA, route='/knowledge/documents')
def n1(m):
    t = table(['Name', 'Folder', 'State', 'Updated', 'Visible to'], [[d[0], d[1], doc_state(d[2]), d[3], d[4]] for d in DOCS], [3, 1, 1, 1, 1])
    tools = row(field('', 'Search documents', True, x='flex:1') + ('' if m else select('', 'All tags') + select('', 'Any state')), 8)
    up = btn(row(icon('upload', 14) + '<span>Upload</span>', 6), 'pri', 'height:36px')
    return app('Documents', 'Documents', tools + t, up, '' if m else folders(), sid='N1', route='/knowledge/documents')


@scr('N2', 'Upload documents', AREA, route='dialog')
def n2(m):
    base = n1(m)
    drop = f'<div style="border:1px dashed {C["bd"]};border-radius:8px;padding:24px;display:flex;flex-direction:column;align-items:center;gap:6px;color:{C["mu"]}">{icon("upload", 22)}{T("Drop files here or browse", 14, 500)}{mu("PDF, Word, Markdown, spreadsheets. Up to 25 MB each.", 12)}</div>'
    files = col(row(icon('file-text', 16, C['mu']) + T('Warranty.pdf', 13, None, None, 'flex:1') + mu('2.1 MB', 12), 8) + progress(70)
                + row(icon('file-x', 16, C['err']) + T('Catalogue scans.zip', 13, None, None, 'flex:1') + mu('48 MB', 12), 8) + T('This file is larger than 25 MB.', 12, 400, C['err']), 8)
    dlg = col(H2('Upload documents') + tabs(['Files', 'Link', 'Paste text']) + drop + files + row(select('Folder', 'Policies') + col(T('Visible to', 13, 500) + seg(['Workspace', 'Team', 'Only me']), 6), 12, 'align-items:flex-end;flex-wrap:wrap')
              + row(spacer() + btn('Cancel', 'sec') + btn('Upload 1 file', 'pri'), 8), 14)
    return overlay(base, dlg, 'N2', 'dialog')


@scr('N3', 'Document detail', AREA, route='/knowledge/documents/[id]')
def n3(m):
    prev = card(col(label('Preview') + T('Refund policy', 18, 500) + mu('Customers may ask for a refund within 30 days of payment. Refunds go back to the original payment method within 5 working days...', 13) + ph('page 1 of 4', 220 if not m else 140), 10), 16, 'flex:1')
    side_ = col(card(col(row(T('Indexing', 14, 500) + spacer() + chip('ready', 'ok'), 8) + mu('48 passages · indexed today 09:12', 12) + btn('Re-index', 'sec', 'height:32px'), 8), 14)
                + card(col(T('Versions', 14, 500) + lst([listrow('v4', 'Today, Maya Rossi', chip('current', 'ok')), listrow('v3', '2 Dec, Noah B.', T('Restore', 13, 500)), listrow('v2', '14 Nov, Maya Rossi', T('Restore', 13, 500))]), 6), 14)
                + card(col(T('Used in answers', 14, 500) + lst([listrow('Customer email draft', 'Yesterday'), listrow('Refund call recap', 'Mon')]), 6), 14), 12, f'width:{"100%" if m else "340px"};flex:none')
    body = col(prev + side_, 12) if m else row(prev + side_, 20, 'align-items:flex-start')
    return app('Documents', 'Refund policy v4.pdf', body, btn('Permissions', 'sec', 'height:36px'), sid='N3', route='/knowledge/documents/[id]')


@scr('N4', 'Permissions', AREA, route='dialog')
def n4(m):
    base = n1(m)
    who = lst([listrow('Acme Studio', 'Whole workspace', select('', 'Can view')), listrow('Support team', '6 people', select('', 'Can edit')), listrow('Noah B.', 'noah@example.com', select('', 'Can view'))])
    dlg = col(H2('Who can see "Policies"') + mu('Documents inherit the folder unless you change them one by one.', 14) + field('', 'Add a person or team', True) + who
              + banner('You cannot remove your own access as the only editor.', 'err') + row(spacer() + btn('Cancel', 'sec') + btn('Save', 'pri'), 8), 12)
    return overlay(base, dlg, 'N4', 'dialog')


@scr('N5', 'Indexing queue', AREA, route='/knowledge/indexing')
def n5(m):
    t = table(['Document', 'State', 'Progress', 'Started'], [['Shipping terms.docx', doc_state('indexing'), progress(55), '09:41'], ['Warranty.pdf', doc_state('queued'), mu('waiting', 12), '—'],
              ['Price list 2027.xlsx', doc_state('failed'), T('Retry', 13, 500), '09:12'], ['Refund policy v4.pdf', doc_state('ready'), mu('48 passages', 12), '09:10']], [3, 1, 2, 1])
    return app('Documents', 'Indexing', tabs(['All', 'Queued', 'Indexing', 'Ready', 'Failed']) + banner('Price list 2027.xlsx failed: the sheet is password protected.', 'err') + t, btn('Re-index all', 'sec', 'height:36px'), sid='N5', route='/knowledge/indexing')


def cite(n): return f'<span style="font-size:11px;padding:0 5px;border:1px solid {C["bd"]};border-radius:4px;color:{C["mu"]};margin:0 2px">{n}</span>'


@scr('N6', 'Ask the knowledge base', AREA, route='/knowledge/ask')
def n6(m):
    ans = bubble('a', f'Refunds are allowed within 30 days of payment{cite(1)}, back to the original payment method within 5 working days{cite(2)}.')
    passages = col(''.join(card(col(row(mu(f'[{i}]', 12) + T(n, 13, 500) + spacer() + T('Open', 13, 500), 8) + mu(q, 13), 4), 12) for i, (n, q) in enumerate([('Refund policy v4.pdf, p.1', '"Customers may ask for a refund within 30 days of payment."'), ('Refund policy v4.pdf, p.2', '"Refunds go back to the original payment method within 5 working days."')], 1)), 8)
    idk = banner('I could not find this in your documents. Try other words, or upload the policy.', 'info')
    noacc = banner('One source matched but you do not have access to it. Ask an admin.', 'warn')
    body = col(bubble('u', 'How long do customers have to ask for a refund?') + ans + passages + idk + noacc, 12, 'flex:1;overflow:hidden') + composer('Ask your documents')
    return app('Documents', 'Ask', body, sid='N6', route='/knowledge/ask')


def wtree(active='Refunds'):
    items = [('Customer care', 0), ('Refunds', 1), ('Shipping', 1), ('Returns', 1), ('Product', 0), ('Pricing', 1), ('Roadmap', 1)]
    rows = ''.join(row(icon('chevron-down' if d == 0 else 'note', 14, C['mu']) + T(n, 14, 500 if n == active else 400), 6, f'height:30px;padding:0 8px 0 {8+d*16}px;border-radius:6px;{"background:"+C["card"]+";box-shadow:inset 0 0 0 1px "+C["bm"] if n == active else ""}') for n, d in items)
    return f'<div style="width:240px;flex:none;border-right:1px solid {C["bm"]};padding:16px;box-sizing:border-box;display:flex;flex-direction:column;gap:2px">{field("", "Search pages", True)}<div style="height:8px"></div>{label("Pages")}{rows}</div>'


def wl(t): return f'<span style="color:{C["info"]};text-decoration:underline;text-underline-offset:3px">{t}</span>'


@scr('N7', 'Wiki', AREA, route='/knowledge/wiki')
def n7(m):
    meta = row(mu('Updated 3 days ago by Eve', 12) + chip('2 sources') + T('History', 13, 500), 10, 'flex-wrap:wrap')
    stale = banner('This page may be out of date: Refund policy v4 changed after it was written.', 'warn')
    text = col(T(f'Customers get a refund within 30 days of payment. See {wl("Returns")} for goods that come back, and {wl("Shipping")} for lost parcels.', 14, 400, None, 'line-height:1.65')
               + H2('Steps', 18) + T('1. Check the order in the shop. 2. Confirm the window. 3. Draft the reply and ask for approval.', 14, 400, None, 'line-height:1.65'), 12)
    src = card(col(label('Sources') + lst([listrow('Refund policy v4.pdf', 'p.1-2'), listrow('Returns FAQ.md', 'section 3')]), 6), 14)
    body = col(meta + stale + text + src, 14)
    return app('Wiki', 'Refunds', body, btn('Edit', 'sec', 'height:36px'), '' if m else wtree(), sid='N7', route='/knowledge/wiki')


def diff(lines):
    out = ''
    for k, t in lines:
        bg = {'-': 'rgba(200,0,10,.08)', '+': 'rgba(17,106,51,.10)', ' ': 'transparent'}[k]
        out += f'<div style="font-size:13px;line-height:1.6;padding:2px 8px;background:{bg};color:{C["fg"]}"><span style="color:{C["mu"]};font-family:monospace;margin-right:8px">{k}</span>{t}</div>'
    return f'<div style="border:1px solid {C["bm"]};border-radius:8px;overflow:hidden">{out}</div>'


@scr('N8', 'Wiki editor', AREA, route='/knowledge/wiki/[page]')
def n8(m):
    ed = card(col(T('Refunds', 22, 400) + T('Customers get a refund within 30 days of payment. See [[Returns]] for goods that come back...', 14, 400, None, 'line-height:1.65') + mu('Markdown · saved 10 s ago', 12), 10), 16)
    sug = card(col(row(label('Eve suggests') + chip('waiting for approval', 'warn'), 8) + diff([(' ', 'Customers get a refund within'), ('-', '30 days of payment.'), ('+', '30 days of payment, 60 days for members.')]) + mu('From Refund policy v4.pdf, p.1', 12) + row(btn('Reject', 'sec') + btn('Approve change', 'pri'), 8), 10), 16)
    return app('Wiki', 'Edit: Refunds', col(ed + sug, 14), row(btn('Cancel', 'ghost', 'height:36px') + btn('Publish', 'sec', 'height:36px'), 8), sid='N8', route='/knowledge/wiki/[page]')


@scr('N9', 'Knowledge settings', AREA, route='/knowledge/settings')
def n9(m):
    src = card(col(T('Sources', 15, 500) + lst([listrow('Google Drive', 'Policies, Support · synced 5 min ago', switch(True)), listrow('Contentful', 'Not connected', btn('Connect', 'sec', 'height:30px')), listrow('Sanity', 'Not connected', btn('Connect', 'sec', 'height:30px')), listrow('Uploads', '92 files', switch(True))]), 6), 16)
    idx = card(col(T('Indexing', 15, 500) + select('Passage size', 'Medium, about 400 words') + select('Keep deleted documents for', '30 days') + select('Embedding model', 'Workspace default') + banner('Changing the embedding model re-indexes every document.', 'info'), 12), 16)
    return app('Documents', 'Knowledge settings', grid([src, idx], 2, 16, 1) + banner('Could not reach Google Drive. Check the connection in Integrations.', 'err'), sid='N9', route='/knowledge/settings')


def graph_svg(w, h, n=26, seed=7, small=False):
    """A settled force layout, drawn by hand: the focused page in the middle, its links on a first ring, their links
    outside. Edges only join neighbours, as a force layout leaves them."""
    import math
    r = random.Random(seed)
    cx, cy = w / 2, h / 2
    k1 = 7 if not small else 6
    R1, R2 = min(w, h) * (0.24 if not small else 0.3), min(w, h) * (0.42 if not small else 0.46)
    sx = 1.35 if w > h * 1.2 else 1.0
    pts, par = [(cx, cy)], [None]
    for i in range(k1):
        a = 2 * math.pi * i / k1 + 0.3
        pts.append((cx + R1 * sx * math.cos(a) + r.uniform(-8, 8), cy + R1 * math.sin(a) + r.uniform(-8, 8))); par.append(0)
    for j in range(n - 1 - k1):
        p = 1 + j % k1
        a = 2 * math.pi * (p - 1) / k1 + 0.3 + r.uniform(-0.35, 0.35)
        rr = R2 * r.uniform(0.85, 1.05)
        pts.append((cx + rr * sx * math.cos(a), cy + rr * math.sin(a))); par.append(p)
    edges = [(i, par[i]) for i in range(1, len(pts))] + [(1 + i, 1 + (i + 1) % k1) for i in range(0, k1, 3)]
    lines = ''.join(f'<line x1="{pts[a][0]:.0f}" y1="{pts[a][1]:.0f}" x2="{pts[b][0]:.0f}" y2="{pts[b][1]:.0f}" stroke="{C["bd"]}" stroke-width="1"/>' for a, b in edges)
    dots = ''
    for i, (x, y) in enumerate(pts):
        rr = (8 if i == 0 else 5 if i <= k1 else 3.5) if not small else (6 if i == 0 else 3.5 if i <= k1 else 2.5)
        fill = C['fg'] if i == 0 else (C['mu'] if i <= k1 else C['bd'])
        dots += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rr}" fill="{fill}"/>'
    names = '' if small else ''.join(f'<text x="{pts[i][0]+12:.0f}" y="{pts[i][1]+4:.0f}" font-size="{13 if i == 0 else 12}" font-weight="{500 if i == 0 else 400}" fill="{C["fg"] if i == 0 else C["mu"]}">{t}</text>' for i, t in enumerate(['Refunds', 'Returns', 'Shipping', 'Pricing', 'Warranty', 'Customer care', 'Refund policy v4', 'Lost parcels']))
    return f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Knowledge graph">{lines}{dots}{names}</svg>'


@scr('N10', 'Knowledge graph', AREA, route='/knowledge/graph')
def n10(m):
    tools = row(field('', 'Find a page', True, x='flex:1' if m else 'width:280px') + ('' if m else row(chip('Pages', 'info') + chip('Documents') + chip('People') + chip('Stale', 'warn'), 6)) + spacer() + ('' if m else row(mu('Depth', 13) + seg(['1', '2', '3'], 1), 8)), 10)
    gw, gh = (356, 560) if m else (770, 676)
    canvas_ = card(graph_svg(gw, gh), 0, 'overflow:hidden;flex:1')
    panel = card(col(row(icon('note', 16, C['mu']) + T('Refunds', 16, 500), 8) + mu('Wiki page · 7 links · 3 backlinks', 12) + T('Customers get a refund within 30 days of payment...', 13, 400, C['mu']) + label('Linked') + lst([listrow('Returns', 'page'), listrow('Refund policy v4.pdf', 'document'), listrow('Shipping', 'page')]) + row(btn('Open page', 'sec', 'height:32px') + btn('Focus here', 'ghost', 'height:32px'), 8), 10), 16, 'width:320px;flex:none')
    body = col(tools + canvas_, 12, 'flex:1') if m else col(tools + row(canvas_ + panel, 16, 'align-items:stretch;flex:1;min-height:0'), 12, 'flex:1;min-height:0')
    return app('Wiki', 'Graph', body, sid='N10', route='/knowledge/graph')


@scr('N11', 'Note with backlinks', AREA, route='/knowledge/wiki/[page]')
def n11(m):
    pop = card(col(mu('Link to a page', 12) + lst([listrow('Returns', 'Customer care'), listrow('Return labels', 'Support')]), 4), 10, f'width:260px;box-shadow:0 8px 24px rgba(0,0,0,.12);background:{C["pop"]}')
    note = card(col(T(f'Customers get a refund within 30 days of payment. Goods that come back follow {wl("Returns")}; for lost parcels see [[Ret', 14, 400, None, 'line-height:1.65') + pop, 10), 16, 'flex:1')
    back = card(col(T('Backlinks', 14, 500) + lst([listrow('Customer care', '"...refunds are handled per [[Refunds]]..."'), listrow('Lost parcels', '"...then follow [[Refunds]]."')]), 6), 14)
    unl = card(col(T('Unlinked mentions', 14, 500) + listrow('Pricing', '"...no refunds on custom orders..."', T('Link', 13, 500)), 6), 14)
    loc = card(col(T('Local graph', 14, 500) + graph_svg(306, 160, 14, 3, True), 8), 14)
    sugg = card(col(row(label('Eve suggests') + chip('2'), 8) + listrow('Link "warranty" to Warranty', 'Found in paragraph 2', T('Add', 13, 500)), 6), 14)
    side_ = col(back + unl + loc + sugg, 12, f'width:{"100%" if m else "340px"};flex:none')
    body = col(note + side_, 12) if m else row(note + side_, 20, 'align-items:flex-start')
    return app('Wiki', 'Refunds', body, btn('Publish', 'sec', 'height:36px'), sid='N11', route='/knowledge/wiki/[page]')
