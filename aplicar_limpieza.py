import re, sys
from collections import defaultdict

PREFIX = '.cefe-'
RUTA = 'app/globals.css'
SALIDA = 'app/globals.limpio.css'

s = open(RUTA, encoding='utf-8').read()
t = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m.group()), s, flags=re.S)

def decls(body, base):
    res, depth, start = [], 0, 0
    for k, ch in enumerate(body):
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        elif ch == ';' and depth == 0:
            res.append((base + start, base + k + 1, body[start:k]))
            start = k + 1
    if body[start:].strip():
        res.append((base + start, base + len(body), body[start:]))
    return res

rules, stack, ini = [], [], 0
for i, ch in enumerate(t):
    if ch == '{':
        stack.append((' '.join(t[ini:i].split()), i, ini))
        ini = i + 1
    elif ch == '}':
        pre, o, st = stack.pop()
        ini = i + 1
        if pre.startswith('@'):
            continue
        while st < o and t[st].isspace():
            st += 1
        media = ' | '.join(p for p, _, _ in stack if p.startswith('@'))
        ds, props = [], {}
        for a, b, txt in decls(t[o + 1:i], o + 1):
            if ':' not in txt:
                continue
            p, v = txt.split(':', 1)
            p = p.strip()
            ds.append((a, b, p))
            props[p] = ' '.join(v.split())
        rules.append(dict(sels=[' '.join(x.split()) for x in pre.split(',')],
                          media=media, props=props, decls=ds,
                          st=st, en=i + 1, line=s.count('\n', 0, o) + 1))
    elif ch == ';' and (not stack or stack[-1][0].startswith('@')):
        ini = i + 1

g = defaultdict(list)
for r in rules:
    for sel in r['sels']:
        for p, v in r['props'].items():
            g[(r['media'], sel, p)].append((r, v))

dead = set()
for (media, sel, p), lst in g.items():
    if len(lst) < 2:
        continue
    imp = [x for x in lst if '!important' in x[1]]
    w = (imp or lst)[-1]
    for r, v in lst:
        if r is not w[0]:
            dead.add((id(r), sel, p))

cortes, n_reglas, n_props = [], 0, 0
for r in rules:
    if not any(x.startswith(PREFIX) for x in r['sels']) or not r['props']:
        continue
    muertas = {p for p in r['props'] if all((id(r), sel, p) in dead for sel in r['sels'])}
    if not muertas:
        continue
    if muertas == set(r['props']):
        fin = r['en']
        while fin < len(s) and s[fin] in ' \t':
            fin += 1
        if fin < len(s) and s[fin] == '\n':
            fin += 1
        cortes.append((r['st'], fin))
        n_reglas += 1
    else:
        for a, b, p in r['decls']:
            if p in muertas:
                cortes.append((a, b))
                n_props += 1

for a, b in sorted(cortes, reverse=True):
    s = s[:a] + s[b:]

# quitar bloques @media que hayan quedado vacios
prev = None
while prev != s:
    prev = s
    s = re.sub(r'@media[^{}]*\{\s*\}\s*', '', s)

open(SALIDA, 'w', encoding='utf-8').write(s)
print(f'Reglas eliminadas: {n_reglas} | declaraciones eliminadas: {n_props}')
print(f'Escrito en {SALIDA}')
