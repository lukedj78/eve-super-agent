import json,os,sys,importlib,glob
import kit
from reg import REG
mods=sys.argv[1:] or [os.path.basename(f)[:-3] for f in sorted(glob.glob('specs_*.py'))]
for m in mods: importlib.import_module(m)
OUT=os.environ.get('PROJ','project'); os.makedirs(OUT,exist_ok=True)
HEAD='''<!doctype html>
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
{b}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
done={}
for sid,s in REG.items():
    for mob in (False,True):
        theme=s['theme']
        body=kit.render(s['fn'],mob,theme)
        w,h=(390,844) if mob else (1440,900)
        fn=f"{sid}-{'phone' if mob else 'desktop'}.dc.html"
        open(f'{OUT}/{fn}','w').write(HEAD.format(t=f"{sid} {s['name']}",b=body,w=w,h=h))
        done[fn]=(sid,s,mob)
json.dump({k:[v[0],v[1]['name'],v[1]['area'],v[2],v[1]['theme']] for k,v in done.items()},open(OUT+'/built.json','w'))
print(len(done),'artboards')
