# -*- coding: utf-8 -*-
"""🔎 LOS RASGOS DE «¿QUIÉN ES?»: de cada candidato, qué pruebas hay, COMO ESTABAN en un momento dado.

Lo usan `bot/decidir_aprende.py` (el modelo) y su examen. Todo pasa por `Mundo`, que se arma «a una hora»: en producción es
ahora; en el examen, la hora en que nació la pregunta, para no mirar nada de lo que se escribió después de contestarla —un
AKA que nació de esa respuesta no es una prueba de ella—. Dlx, 19/12/2026: *«qué tipo de evidencia o pruebas tenemos hasta
este momento… asegúrate de medir bien eso»*.

⚠️ Puro: no sale a la red ni escribe. `bot/decidir_aprende.py --auto` lo prueba.
"""
import bisect
import collections
import difflib
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)
import decidir as D                                      # noqa: E402

H_ANTES, H_DESPUES = 13, 5

#: (nombre, en palabras). El orden es el del vector. Todos van de 0 a 1, o de −1 a 1 donde 0 es «no se sabe»
RASGOS = [
    ('ins_evento', 'su cuenta se anotó con ese nombre a ese evento'),
    ('ins_staff', 'lo anotó una cuenta suya que es staff de ese servidor'),
    ('ins_veces', 'se anotó sola con ese nombre (cuántas veces)'),
    ('ins_otros', 'cuántas otras cuentas se anotaron con ese nombre'),
    ('anota_varios', 'a cuántos nombres distintos anota esa cuenta'),
    ('discord_aca', 'es la única cuenta del servidor que se llama así en Discord'),
    ('discord', 'una cuenta suya se llama así en Discord'),
    ('discord_parecido', 'en Discord se llama parecido'),
    ('letras', 'se escribe parecido a su nombre de la Lista'),
    ('contiene', 'un nombre está dentro del otro'),
    ('bandera', 'la bandera coincide (o no) con su país'),
    ('servidor', 'su cuenta está (o no) en el servidor del evento'),
    ('llave', 'la llave lo menciona o lo hizo pasar de ronda con ese nombre'),
    ('voz', 'su voz se grabó en ese lado'),
    ('sin_aparecer', 'se anotó a ese evento y no aparece en la llave'),
    ('en_llave', 'ya está en esa llave con su nombre'),
    ('misma_ronda', 'estuvieron juntos o en contra, o en la misma ronda'),
]
NOMBRES = [x[0] for x in RASGOS]


def n_(s):
    return D.norm(D._sin_bandera(str(s or '')))


def _llano():
    """`sheet/letras.py`, si ya está: «TøKīØ» es tokio. Sin él, la normalización de siempre."""
    try:
        import letras
        return lambda s: letras.llano(D._sin_bandera(str(s or ''))) or n_(s)
    except Exception:                                    # noqa: BLE001
        return n_


def log01(x, tope=20.0):
    """0 → 0, 1 → 0,23, `tope` o más → 1."""
    import math
    return min(1.0, math.log1p(max(0, x)) / math.log1p(tope))


def nombres_de_llave(L):
    """`{nombre normalizado}` de todos los que escribe una llave."""
    return ({n_(m) for r in L.get('rondas') or [] for b in r.get('b') or [] for l in b[0] or [] for m in D._miembros(l)}
            | {n_(r[0]) for r in L.get('tabla') or [] if r}) - {''}


def rondas_de_llave(L):
    """`[{nombres de esa ronda}]`."""
    return [{n_(m) for b in r.get('b') or [] for l in b[0] or [] for m in D._miembros(l)} - {''} for r in L.get('rondas') or []]


class Mundo:
    """Lo que se sabía en un momento. `t`: ms (None = todo). `lista`: `[(nombre, cuenta, iso, desde ms)]`; `insc`: `[(ms, sv,
    cuenta, nombre normalizado)]`; `llaves`: `{n: (ms, llave)}`; `identidad`, `grabadas`, `apodos`, `en`, `donde`, `staff`: ver
    `de_hoy()`. Se arma una vez y `a_la_hora(t)` da una vista."""

    def __init__(self, lista, insc, llaves, identidad, apodos, en, donde, staff=lambda did, sv: False, grabadas=None,
                 cuentas=None, alias=None):
        self.ll = _llano()
        self.lista = [(r, d, iso, t, n_(r), self.ll(r)) for r, d, iso, t in lista if n_(r)]
        self.por_id = {}
        for r, d, _i, t, _k, _l in self.lista:
            if d:
                self.por_id.setdefault(str(d), (r, t))
        for r, ids in (cuentas or {}).items():
            for d in ids or []:
                self.por_id.setdefault(str(d), (r, 0))
        self.iso = {r: iso for r, _d, iso, *_x in self.lista}
        self.ids = collections.defaultdict(set)
        for d, (r, _t) in self.por_id.items():
            self.ids[r].add(d)
        self.insc = sorted(insc)
        self.i_k, self.i_d = collections.defaultdict(list), collections.defaultdict(list)
        for x in self.insc:
            self.i_k[x[3]].append(x)
            self.i_d[x[2]].append(x)
        self.sv_t = collections.defaultdict(list)
        for x in self.insc:
            self.sv_t[x[1]].append(x)
        self.llaves = llaves
        self.rondas = {n: (t, rondas_de_llave(L)) for n, (t, L) in llaves.items()}
        self.en_ronda = collections.defaultdict(list)
        for n, (t, rs) in self.rondas.items():
            for i, r in enumerate(rs):
                for k in r:
                    self.en_ronda[k].append((t, n, i))
        self.identidad, self.apodos, self.en, self.donde, self.staff = identidad, apodos, en, donde, staff
        self.grabadas = grabadas or {}
        self.se_llama = collections.defaultdict(set)     # cómo se llama cada cuenta en Discord, en cualquier lado
        for nom, ds in apodos.items():
            for d in ds:
                self.se_llama[d].add(nom)
        # las dos formas de escribir a cada persona en las llaves: su nombre y sus alias DE ANTES
        self.alias = collections.defaultdict(list)
        for a, (r, t) in (alias or {}).items():
            self.alias[r].append((a, t))

    # ── un caso: {'n': evento, 'nombre': como lo escribe la llave, 't': ms}
    def ventana(self, n):
        import llaves_web as LW
        L = (self.llaves.get(str(n)) or (0, {}))[1]
        ms = LW._primero(L.get('links'))
        if ms is None:
            ms = LW.ms_de_fecha(L.get('fecha'))
            return (None, None) if ms is None else (ms - 12 * 3600000, ms + 12 * 3600000)
        return ms - H_ANTES * 3600000, ms + H_DESPUES * 3600000

    def caras(self, real, t, salvo=''):
        """Cómo se lo escribe en las llaves: su nombre y los alias que ya tenía. `salvo`: el nombre que se pregunta, que nunca
        cuenta como suyo —sería mirar la respuesta—."""
        return ({n_(real)} | {a for a, ta in self.alias.get(real) or () if ta <= t}) - {salvo}

    def juntos(self, real, k, t):
        """Las llaves de antes de `t` donde `real` y `k` están en la misma ronda."""
        a = {(n, i) for c in self.caras(real, t, k) for tt, n, i in self.en_ronda.get(c) or () if tt <= t}
        b = {(n, i) for tt, n, i in self.en_ronda.get(k) or () if tt <= t}
        return {n for n, _i in a & b}

    def candidatos(self, caso, tope=12):
        """`{persona de la Lista: {rasgo: valor}}` de un caso. Pura."""
        k, lk, n, t = n_(caso['nombre']), self.ll(caso['nombre']), str(caso['n']), caso.get('t') or float('inf')
        L = (self.llaves.get(n) or (0, {}))[1]
        sv = L.get('sv') or ''
        de, ha = self.ventana(n)
        ha = min(ha, t) if ha is not None else None
        hay = nombres_de_llave(L)
        C = collections.OrderedDict()

        def de_id(d):
            x = self.por_id.get(str(d))
            return x[0] if x and x[1] <= t else None

        def pon(real, rasgo, v):
            if not real or n_(real) == k:
                return
            c = C.setdefault(real, dict.fromkeys(NOMBRES, 0.0))
            c[rasgo] = max(c[rasgo], v) if v >= 0 else min(c[rasgo], v)
        # ✍️ las inscripciones con ese nombre
        ins = [x for x in self.i_k.get(k) or () if x[0] <= t]
        dias = collections.defaultdict(set)
        for ms, s, d, _k in ins:
            dias[d].add((s, int(ms // 86400000)))
        for ms, s, d, _k in ins:
            if de is not None and s == sv and de <= ms <= ha:
                pon(de_id(d), 'ins_staff' if self.staff(d, sv) else 'ins_evento', 1.0)
        cuentas = {de_id(d) or d for d in dias}
        for d, v in dias.items():
            pon(de_id(d), 'ins_veces', log01(len(v)))
        # 💬 Discord
        ids = self.apodos.get(k) or set()
        aca = [d for d in ids if sv and k in ((self.en.get(d) or {}).get(sv) or ())] or [d for d in ids if sv in (self.donde.get(d) or ())]
        for d in ids:
            pon(de_id(d), 'discord', 1.0)
        if len(aca) == 1:
            pon(de_id(aca[0]), 'discord_aca', 1.0)
        # 📄 la llave
        I = (self.identidad.get(D._clave_ev((L.get('nombre'), sv, L.get('fecha')))) or {})
        for a, b in (I.get('crece') or []) + (I.get('parecido') or []):
            if k in (n_(a), n_(b)) and n_(a) != n_(b):
                o = n_(a) if n_(b) == k else n_(b)
                for r, _d, _i, tr, kr, _lr in self.lista:
                    if tr <= t and o in self.caras(r, t, k):
                        pon(r, 'llave', 1.0)
                        break
        did = (I.get('menciones') or {}).get(k)
        if did:
            pon(de_id(did), 'llave', 1.0)
        # 🎙️ la voz
        mids = {str(u).rstrip('/').rsplit('/', 1)[-1] for u in L.get('links') or []}
        for m in mids:
            for b in (self.grabadas.get(m) or {}).get('b') or []:
                for lado, v in zip(b.get('l') or [], b.get('voz') or []):
                    if n_(lado) == k and len(v) == 1:
                        pon(de_id(v[0]), 'voz', 1.0)
        # 🔤 las letras
        if len(k) >= 3:
            for r, _d, _i, tr, kr, lr in self.lista:
                if tr > t or kr == k or len(kr) < 3:
                    continue
                if lr == lk:
                    pon(r, 'letras', 1.0)
                    continue
                if min(len(k), len(kr)) >= 3 and (kr in k or k in kr):
                    pon(r, 'contiene', min(len(k), len(kr)) / max(len(k), len(kr)))
                sm = difflib.SequenceMatcher(None, lr, lk)
                if abs(len(kr) - len(k)) <= 6 and sm.real_quick_ratio() >= .7 and sm.quick_ratio() >= .7:
                    q = sm.ratio()
                    if q >= .7:
                        pon(r, 'letras', q)
        # 📝 los que se anotaron a ese evento y no aparecen
        if de is not None:
            xs = self.sv_t.get(sv) or []
            i0 = bisect.bisect_left(xs, (de,))
            for ms, _s, d, kk in xs[i0:]:
                if ms > ha:
                    break
                r = de_id(d)
                if r and not (self.caras(r, t, k) & hay) and kk not in hay:
                    if r in C or len(C) < 40:
                        pon(r, 'sin_aparecer', 1.0)
        bs = {D._iso(b) for b in D._BANDERA.findall(str(caso['nombre']))}
        for r, c in C.items():
            suyas = [d for d in self.ids.get(r) or () if self.por_id[d][1] <= t]
            c['ins_otros'] = log01(len(cuentas - {r}), 5)
            c['anota_varios'] = log01(len({x[3] for d in suyas for x in self.i_d.get(d) or () if x[0] <= t and x[3] not in (k, n_(r))}))
            iso = self.iso.get(r)
            if bs and iso:
                c['bandera'] = 1.0 if iso in bs else -1.0
            if suyas and sv:
                en = set().union(*[set(self.donde.get(d) or ()) for d in suyas])
                c['servidor'] = (1.0 if sv in en else -1.0) if en else 0.0
            if not c['discord'] and suyas:
                for d in suyas:
                    for nom in self.se_llama.get(d) or ():
                        if len(nom) >= 4 and len(k) >= 4 and (nom in k or k in nom or difflib.SequenceMatcher(None, nom, k).ratio() >= .8):
                            c['discord_parecido'] = 1.0
            c['en_llave'] = float(bool(self.caras(r, t, k) & hay))
            c['misma_ronda'] = float(bool(self.juntos(r, k, t)))
        # los que sólo «no aparecen» son muchos y dicen poco: se quedan los que tienen algo más, y después ésos
        fuerte = lambda c: sum(c[x] for x in ('ins_evento', 'ins_staff', 'ins_veces', 'discord', 'llave', 'voz', 'letras', 'contiene',
                                              'discord_parecido'))                                   # noqa: E731
        orden = sorted(C.items(), key=lambda x: -fuerte(x[1]))
        return collections.OrderedDict(orden[:tope])


def insc_de(hist, anuncios=(), gente=None):
    """`[(ms, sv, cuenta, nombre normalizado)]` del historial, de `anuncios.json` y de las fotos de cada evento
    (`gente_eventos.json`). De una inscripción de varios, cada nombre. Sin repetir."""
    out = set()
    for f in hist or ():
        if len(f) >= 4 and str(f[2]).isdigit() and f[3]:
            t = D._ms_de_mensaje(f[0])
            if t is not None:
                out.add((t, str(f[1]), str(f[2]), str(f[3])))
    for x in anuncios or ():
        t = D._ms_de_mensaje(x.get('msg_id')) or D._ms_iso(x.get('cuando'))
        if t and str(x.get('discord_id') or '').isdigit():
            for k in D._nombres_insc(x.get('texto')):
                out.add((t, str(x.get('servidor') or ''), str(x['discord_id']), k))
    for sv, xs in (gente or {}).items():
        for x in xs:
            t = D._ms_de_mensaje(x.get('id')) or D._ms_iso(x.get('c'))
            if t and str(x.get('cuenta') or '').isdigit():
                for k in D._nombres_insc(x.get('t')):
                    out.add((t, sv, str(x['cuenta']), k))
    return sorted(out)


def gente_por_sv(g, llaves):
    """`{sv: [inscripción]}` de `datos/gente_eventos.json`, que las guarda por número de evento."""
    out = collections.defaultdict(list)
    for n, x in (g or {}).items():
        sv = ((llaves.get(str(n)) or (0, {}))[1] or {}).get('sv')
        if sv and isinstance(x, dict):
            out[sv] += [y for y in x.get('ins') or [] if isinstance(y, dict)]
    return out


def vector(c):
    return [float(c.get(x) or 0.0) for x in NOMBRES]


def dicho(c):
    """Los rasgos que tiene un candidato, en palabras."""
    out = []
    for k, txt in RASGOS:
        v = c.get(k) or 0
        if v > 0 and k not in ('ins_otros', 'anota_varios'):
            txt = re.sub(r' \((o no|cuántas veces)\)', '', txt)
            out.append(txt if v >= 1 or k == 'ins_veces' else '%s (%d %%)' % (txt, round(100 * v)))
        elif v < 0:
            out.append('NO: ' + re.sub(r' \(o no\)', '', txt))
    return out
