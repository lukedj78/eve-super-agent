"""Lay out the Claude Design canvas: one page per area, one row per screen, its states side by side.

    PROJ=project python3 build.py && python3 canvas.py <canvas.json in> <real.json or -> <out dir>

Columns, aligned on each page: desktop; desktop loading, empty and error in one frame (a dashed slot says when a
screen has no such state); phone; phone states; dark; the running app (light and dark). A title over every row names
the screen, a title over every column names what it shows.

real.json maps a screen ID to its screenshots, uploaded as canvas assets: {"B1": {"desktop": "/_blob/...", "phone": ...,
"desktop-dark": ..., "phone-dark": ...}}. A canvas holds at most 512 files, so the states of a screen share one frame
per device (labelled slots side by side), and images are assets, not files.
Pages, boards and notes of the canvas that this script does not draw (style options, tokens, splash) are kept."""
import json, os, shutil, sys

src, realf, out = sys.argv[1], sys.argv[2], sys.argv[3]
PROJ = os.environ.get('PROJ', 'project')
canvas = json.load(open(src))
built = json.load(open(os.path.join(PROJ, 'built.json')))
real = json.load(open(realf)) if realf != '-' else {}
os.makedirs(os.path.join(out, 'project'), exist_ok=True)

W = {'desktop': (1440, 900), 'phone': (390, 844)}
GAP, LAB = 80, 56          # gap between frames and between slots, label strip over each slot
ROW, GROUP = 1460, 240     # row pitch, extra gap between column groups
STATES = ['loading', 'empty', 'error']
from states import ASIDE_EMPTY
ASIDE_NOTE = 'Empty chat list: on the phone it is in the sidebar sheet, drawn like the desktop column.'
NO_STATE = {'empty': 'No empty state: this view always has content.', 'loading': 'No loading state.', 'error': 'No error state.'}

HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{t}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&amp;family=Geist+Mono&amp;display=swap">
<style>body{{margin:0}}</style>
</helmet>
<div style="width:{w}px;height:{h}px;display:flex;gap:{gap}px;align-items:flex-start;background:#ffffff;font-family:'Inter',system-ui,sans-serif">{b}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''


def body_of(fn):
    """The artboard's root element, as build.py wrote it."""
    t = open(os.path.join(PROJ, fn)).read()
    return t.split('</helmet>', 1)[1].split('</x-dc>', 1)[0].strip()


def slot(label, inner, w, h):
    lab = f'<div style="height:{LAB}px;display:flex;align-items:center;font-size:22px;font-weight:500;color:#0c0a08">{label}</div>'
    return f'<div style="width:{w}px;flex:none">{lab}<div style="width:{w}px;height:{h}px;overflow:hidden;position:relative">{inner}</div></div>'


def none_box(text, w, h):
    return f'<div style="width:{w}px;height:{h}px;box-sizing:border-box;border:1px dashed #d3d3d3;border-radius:12px;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-size:20px;color:#6d6c6b">{text}</div>'


def img(url, w, h, alt):
    return f'<img src="{url}" alt="{alt}" style="display:block;width:{w}px;height:{h}px">'


def board(fn, title, slots):
    """slots: [(label, inner, w, h)]; one frame holding them side by side, labels above."""
    w = sum(s[2] for s in slots) + GAP * (len(slots) - 1)
    h = max(s[3] for s in slots) + LAB
    open(os.path.join(out, 'project', fn), 'w').write(HEAD.format(t=title, w=w, h=h, gap=GAP, b=''.join(slot(*s) for s in slots)))
    return w, h


# what build.py drew, by screen
screens, area_of, name_of, cells = [], {}, {}, {}
for fn, (sid, name, area, mob, theme, var) in built.items():
    if sid not in area_of:
        screens.append(sid); area_of[sid] = area; name_of[sid] = name
    cells[(sid, 'phone' if mob else 'desktop', 'dark' if theme == 'dark' else var)] = fn

# one row of frames per screen: (column, file, w, h, title)
rows_of = {}
for sid in screens:
    nm = name_of[sid]; row = []
    for dev in ('desktop', 'phone'):
        w, h = W[dev]
        fn = cells[(sid, dev, None)]
        shutil.copy(os.path.join(PROJ, fn), os.path.join(out, 'project', fn))
        row.append((dev, fn, w, h, f"{sid} · {nm} · {dev}"))
        if any((sid, dev, v) in cells for v in STATES):
            sl = [(v.capitalize(), body_of(cells[(sid, dev, v)]) if (sid, dev, v) in cells else none_box(
                ASIDE_NOTE if (v == 'empty' and sid in ASIDE_EMPTY) else NO_STATE[v], w, h), w, h) for v in STATES]
            sfn = f"{sid}-{dev}-states.dc.html"
            bw, bh = board(sfn, f"{sid} {nm}, {dev} states", sl)
            row.append((dev + '-states', sfn, bw, bh, f"{sid} · {nm} · {dev} · loading, empty, error"))
    if (sid, 'desktop', 'dark') in cells:
        sl = [(f"{d.capitalize()}, dark", body_of(cells[(sid, d, 'dark')]), *W[d]) for d in ('desktop', 'phone')]
        bw, bh = board(f"{sid}-dark.dc.html", f"{sid} {nm}, dark", sl)
        row.append(('dark', f"{sid}-dark.dc.html", bw, bh, f"{sid} · {nm} · dark"))
    if sid in real:
        sl = [(f"Running app, {d}{', dark' if k.endswith('dark') else ''}", img(real[sid][k], *W[d], f"{sid} running app"), *W[d])
              for k in ('desktop', 'phone', 'desktop-dark', 'phone-dark') if k in real[sid] for d in [k.split('-')[0]]]
        bw, bh = board(f"{sid}-real.dc.html", f"{sid} {nm}, running app", sl)
        row.append(('real', f"{sid}-real.dc.html", bw, bh, f"{sid} · {nm} · running app"))
    rows_of[sid] = row

COLS = ['desktop', 'desktop-states', 'phone', 'phone-states', 'dark', 'real']
LABEL = {'desktop': 'Desktop', 'desktop-states': 'Desktop: loading, empty, error', 'phone': 'Phone',
         'phone-states': 'Phone: loading, empty, error', 'dark': 'Dark', 'real': 'Running app'}

pages = canvas['pages']
pid = {p['name']: p['id'] for p in pages}
for area in dict.fromkeys(area_of.values()):
    if area not in pid:
        new = {'id': f"q{len([p for p in pages if p['id'].startswith('q')])}", 'name': area}
        at = next((i + 1 for i, p in enumerate(pages) if p['name'] == 'Memory and knowledge'), len(pages))
        pages.insert(at, new); pid[area] = new['id']

ours = {f for r in rows_of.values() for (_, f, *_x) in r}
boards = {k: v for k, v in canvas['boards'].items() if k.split('-')[0] not in area_of}
notes = {k: v for k, v in canvas.get('notes', {}).items() if not (k.startswith('row-') or k.startswith('col-'))}

for area in dict.fromkeys(area_of.values()):
    page = pid[area]
    rows = sorted((s for s in screens if area_of[s] == area), key=lambda s: (s[0], int(s[1:]) if s[1:].isdigit() else 0))
    width = {c: max((w for s in rows for (cc, _, w, *_x) in rows_of[s] if cc == c), default=0) for c in COLS}
    xs, x = {}, 0
    for c in COLS:
        if not width[c]: continue
        xs[c] = x; x += width[c] + GAP + (GROUP if c in ('phone-states', 'dark') or (c == 'phone' and not width['phone-states']) else 0)
    for c in xs:
        notes[f"col-{page}-{c}"] = {'x': xs[c], 'y': -600, 'text': LABEL[c], 'kind': 'title1', 'maxW': width[c], 'page': page}
    for r, sid in enumerate(rows):
        y = r * ROW
        notes[f"row-{sid}"] = {'x': 0, 'y': y - 260, 'text': f"{sid}  {name_of[sid]}", 'kind': 'title1', 'maxW': 2960, 'page': page}
        for (c, fn, w, h, title) in rows_of[sid]:
            boards[fn] = {'x': xs[c], 'y': y + (LAB if c in ('desktop', 'phone') else 0), 'w': w, 'h': h, 'title': title, 'page': page}

canvas['pages'] = pages
canvas['boards'] = boards
canvas['order'] = [k for k in canvas['order'] if k in boards] + [k for k in boards if k not in canvas['order']]
canvas['notes'] = notes
json.dump(canvas, open(os.path.join(out, 'project', 'canvas.json'), 'w'), indent=1)
print(len(boards), 'boards,', len(notes), 'notes,', len(pages), 'pages,', len(ours), 'files written')
