"""Lay out the Claude Design canvas: one page per area, one row per screen, its states side by side.

    PROJ=project python3 build.py && python3 canvas.py <canvas.json in> <real.json or -> <out dir>

Columns, packed per page (a column appears only when a screen on the page uses it): desktop normal, loading,
empty, error; phone normal, loading, empty, error; dark desktop and phone; then screenshots of the running app
(light and dark). A title over every row names the screen, a title over every column names the state.

real.json maps a screen ID to its screenshots: {"B1": {"desktop": "...png", "phone": "...", "desktop-dark": "...",
"phone-dark": "..."}}. Each becomes an artboard that shows the image, copied under <out>/project/real/.
Pages, boards and notes of the canvas that this script does not draw (style options, tokens, splash) are kept."""
import json, os, shutil, sys

src, realf, out = sys.argv[1], sys.argv[2], sys.argv[3]
PROJ = os.environ.get('PROJ', 'project')
canvas = json.load(open(src))
built = json.load(open(os.path.join(PROJ, 'built.json')))
real = json.load(open(realf)) if realf != '-' else {}
os.makedirs(os.path.join(out, 'project', 'real'), exist_ok=True)

W = {'desktop': (1440, 900), 'phone': (390, 844)}
COLS = [('desktop', None, 'Desktop'), ('desktop', 'loading', 'Loading'), ('desktop', 'empty', 'Empty'),
        ('desktop', 'error', 'Error'), ('phone', None, 'Phone'), ('phone', 'loading', 'Loading'),
        ('phone', 'empty', 'Empty'), ('phone', 'error', 'Error'), ('desktop', 'dark', 'Dark'), ('phone', 'dark', 'Dark'),
        ('desktop', 'real', 'Real app'), ('phone', 'real', 'Real app'), ('desktop', 'real-dark', 'Real app, dark'),
        ('phone', 'real-dark', 'Real app, dark')]
GAP, ROW, GROUP = 80, 1400, 240  # between frames, row pitch, extra gap between the states, dark and real groups
def grp(c): return {'dark': 'dark', 'real': 'real', 'real-dark': 'real-dark'}.get(c[1], 'states')

REAL_HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{t}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>body{{margin:0}}</style>
</helmet>
<div style="width:{w}px;height:{h}px;overflow:hidden;background:#ffffff"><img src="./real/{img}" alt="{t}" style="display:block;width:{w}px;height:{h}px"></div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''

# screens in build order, their boards by column
screens, area_of, name_of = [], {}, {}
cells = {}
for fn, (sid, name, area, mob, theme, var) in built.items():
    dev = 'phone' if mob else 'desktop'
    key = 'dark' if theme == 'dark' else var
    if sid not in area_of:
        screens.append(sid); area_of[sid] = area; name_of[sid] = name
    cells[(sid, dev, key)] = fn
for sid, shots in real.items():
    for k, path in shots.items():
        dev, _, dark = k.partition('-')
        img = f"{sid}-{k}.png"
        shutil.copy(path, os.path.join(out, 'project', 'real', img))
        fn = f"{sid}-{dev}-real{'-dark' if dark else ''}.dc.html"
        w, h = W[dev]
        t = f"{sid} {name_of.get(sid, '')}, running app ({dev}{', dark' if dark else ''})"
        open(os.path.join(out, 'project', fn), 'w').write(REAL_HEAD.format(t=t, w=w, h=h, img=img))
        cells[(sid, dev, 'real-dark' if dark else 'real')] = fn

pages = canvas['pages']
pid = {p['name']: p['id'] for p in pages}
for area in dict.fromkeys(area_of.values()):
    if area not in pid:
        new = {'id': f"q{len([p for p in pages if p['id'].startswith('q')])}", 'name': area}
        at = next((i + 1 for i, p in enumerate(pages) if p['name'] == 'Memory and knowledge'), len(pages))
        pages.insert(at, new); pid[area] = new['id']

drawn = set(cells.values())
boards = {k: v for k, v in canvas['boards'].items() if k not in drawn and not k.split('.')[0].split('-')[0] in area_of}
notes = {k: v for k, v in canvas.get('notes', {}).items() if not (k.startswith('row-') or k.startswith('col-'))}

for area in dict.fromkeys(area_of.values()):
    page = pid[area]
    rows = sorted((s for s in screens if area_of[s] == area), key=lambda s: (s[0], int(s[1:]) if s[1:].isdigit() else 0))
    used = [c for c in COLS if any((s, c[0], c[1]) in cells for s in rows)]
    xs, x, prev = {}, 0, None
    for c in used:
        if prev and grp(prev) != grp(c): x += GROUP
        xs[c] = x; x += W[c[0]][0] + GAP; prev = c
    for c in used:
        dev, var, label = c
        notes[f"col-{page}-{dev}-{var or 'normal'}"] = {'x': xs[c], 'y': -560, 'text': label, 'kind': 'title1',
                                                       'maxW': W[dev][0], 'page': page}
    for r, sid in enumerate(rows):
        y = r * ROW
        notes[f"row-{sid}"] = {'x': 0, 'y': y - 250, 'text': f"{sid}  {name_of[sid]}", 'kind': 'title1',
                               'maxW': x - GAP, 'size': 'l', 'page': page}
        for c in used:
            fn = cells.get((sid, c[0], c[1]))
            if not fn: continue
            dev, var, label = c
            w, h = W[dev]
            state = {None: '', 'loading': ' · loading', 'empty': ' · empty', 'error': ' · error', 'dark': ' · dark',
                     'real': ' · running app', 'real-dark': ' · running app, dark'}[var]
            boards[fn] = {'x': xs[c], 'y': y, 'w': w, 'h': h, 'title': f"{sid} · {name_of[sid]} · {dev}{state}", 'page': page}

canvas['pages'] = pages
canvas['boards'] = boards
canvas['order'] = [k for k in canvas['order'] if k in boards] + [k for k in boards if k not in canvas['order']]
canvas['notes'] = notes
json.dump(canvas, open(os.path.join(out, 'project', 'canvas.json'), 'w'), indent=1)
for fn in drawn:
    if os.path.exists(os.path.join(PROJ, fn)): shutil.copy(os.path.join(PROJ, fn), os.path.join(out, 'project', fn))
print(len(boards), 'boards,', len(notes), 'notes,', len(pages), 'pages')
