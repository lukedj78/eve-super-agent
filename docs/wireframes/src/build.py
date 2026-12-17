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
from states import KIND, EMPTY, DARK
def variants(sid):
    """States drawn beside the page: every page that loads data (KIND) gets loading and error, and empty when
    states.EMPTY has one. The normal state is None."""
    if sid not in KIND: return [None]
    return [None,'loading']+(['empty'] if sid in EMPTY else [])+['error']
done={}
for sid,s in REG.items():
    normal={}
    for var in variants(sid):
        kit.VARIANT=var
        for mob in (False,True):
            body=kit.render(s['fn'],mob,s['theme'])
            if var and body==normal[mob]: print('no variant drawn:',sid,var,'phone' if mob else 'desktop'); continue
            if not var: normal[mob]=body
            w,h=(390,844) if mob else (1440,900)
            fn=f"{sid}-{'phone' if mob else 'desktop'}{'-'+var if var else ''}.dc.html"
            name=s['name']+(f' ({var})' if var else '')
            open(f'{OUT}/{fn}','w').write(HEAD.format(t=f"{sid} {name}",b=body,w=w,h=h))
            done[fn]=[sid,s['name'],s['area'],mob,s['theme'],var]
    kit.VARIANT=None
    if sid in DARK:  # the normal state again in the dark theme, for the screens being built now
        for mob in (False,True):
            w,h=(390,844) if mob else (1440,900)
            fn=f"{sid}-{'phone' if mob else 'desktop'}-dark.dc.html"
            open(f'{OUT}/{fn}','w').write(HEAD.format(t=f"{sid} {s['name']} (dark)",b=kit.render(s['fn'],mob,'dark'),w=w,h=h))
            done[fn]=[sid,s['name'],s['area'],mob,'dark',None]
json.dump(done,open(OUT+'/built.json','w'))
print(len(done),'artboards')
