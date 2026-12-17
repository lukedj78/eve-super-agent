REG={}   # id -> dict(name, area, fn, theme)
def scr(sid,name,area,theme='light',route=''):
    def deco(fn):
        REG[sid]=dict(name=name,area=area,fn=fn,theme=theme,route=route); return fn
    return deco
