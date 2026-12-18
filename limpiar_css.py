import re, bisect, sys
from collections import defaultdict

PREFIX = '.cefe-'   # '' para analizar todos los selectores
RUTA = 'app/globals.css'

s = open(RUTA, encoding='utf-8').read()
capas = [(m.start(), m.group(1).strip()[:26])
         for m in re.finditer(r'/\* ===== (?!FIN)(.+?) ===== \*/', s)]
starts = [a for a, _ in capas]

# comentarios -> espacios (mantiene offsets y numeros de linea)
t = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m.group()), s, flags=re.S)

rules, stack, ini = [], [], 0
for i, ch in enumerate(t):
    if ch == '{':
        stack.append((' '.join(t[ini:i].split()), i))
        ini = i + 1
    elif ch == '}':
        pre, o = stack.pop()
        ini = i + 1
        if pre.startswith('@'):
            continue
        media = ' | '.join(p for p, _ in stack if p.startswith('@'))
        props = {}
        for d in re.split(r';(?![^(]*\))', t[o + 1:i]):
            if ':' in d:
                p, v = d.split(':', 1)
                props[p.strip()] = ' '.join(v.split())
        k = bisect.bisect_right(starts, o) - 1
        rules.append(dict(
            sels=[' '.join(x.split()) for x in pre.split(',')],
            media=media,
            props=props,
            line=s.count('\n', 0, o) + 1,
            capa=capas[k][1] if k >= 0 else '(antes)'))
    elif ch == ';' and (not stack or stack[-1][0].startswith('@')):
        ini = i + 1

# agrupar por (media, selector, propiedad)
g = defaultdict(list)
for r in rules:
    for sel in r['sels']:
        for p, v in r['props'].items():
            g[(r['media'], sel, p)].append((r, v))

dead, win = set(), {}
for key, lst in g.items():
    if len(lst) < 2:
        continue
    imp = [x for x in lst if '!important' in x[1]]
    w = (imp or lst)[-1]
    for r, v in lst:
        if r is not w[0]:
            k2 = (id(r), key[1], key[2])
            dead.add(k2)
            win[k2] = (w[0]['line'], v == w[1])

def muerta(r, sel, p):
    return (id(r), sel, p) in dead

enteras, parciales = [], []
for r in rules:
    if not any(x.startswith(PREFIX) for x in r['sels']) or not r['props']:
        continue
    m = [(sel, p) for sel in r['sels'] for p in r['props'] if muerta(r, sel, p)]
    total = len(r['sels']) * len(r['props'])
    if len(m) == total:
        enteras.append(r)
    elif m:
        parciales.append((r, sorted({p for _, p in m})))

out = [f'REGLAS ENTERAS ELIMINABLES: {len(enteras)}']
for r in enteras:
    sel, p = r['sels'][0], next(iter(r['props']))
    wl, igual = win[(id(r), sel, p)]
    out.append(f"  L{r['line']:<5} [{r['capa']}] {r['media'] or '-'} "
               f"{', '.join(r['sels'])}  (pisada por L{wl}{', identica' if igual else ''})")

out.append(f'\nREGLAS CON PROPIEDADES MUERTAS: {len(parciales)}')
for r, ps in parciales:
    out.append(f"  L{r['line']:<5} [{r['capa']}] {r['media'] or '-'} "
               f"{', '.join(r['sels'])}  -> borrar: {', '.join(ps)}")

open('reporte_css.txt', 'w', encoding='utf-8').write('\n'.join(out))
print('\n'.join(out[:60]))
print('\nReporte completo en reporte_css.txt (%d lineas)' % len(out))
