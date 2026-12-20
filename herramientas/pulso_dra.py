# -*- coding: utf-8 -*-
"""📈 EL PULSO DE DRA: 14 días de mensajes, gente y personal (Dlx, 20/12/2026: «lanzar las funcionalidades dependiendo de la
actividad y también del personal»). A mano, desde la raíz del repo:  python herramientas/pulso_dra.py
Sólo lee y sólo imprime números (y las cuentas del staff): no guarda nada ni un mensaje. No mide la voz.
"""
import sys,os,time,json,datetime as dt
sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'bot'))
import requests, fotos as F
try: sys.stdout.reconfigure(encoding='utf-8',errors='replace')
except AttributeError: pass
from concurrent.futures import ThreadPoolExecutor
from collections import Counter,defaultdict
from zoneinfo import ZoneInfo
ET=ZoneInfo('America/New_York');G='841017460341604382'
H={'Authorization':'Bot '+F.env('DISCORD_TOKEN',obligatorio=False)}
S=requests.Session();S.headers.update(H)
def get(u):
    for _ in range(6):
        r=S.get('https://discord.com/api/v10'+u,timeout=15)
        if r.status_code==429: time.sleep(float(r.json().get('retry_after',1))+.1);continue
        return r.json() if r.status_code==200 else None
g=get('/guilds/%s?with_counts=true'%G);print('miembros',g.get('approximate_member_count'),'conectados',g.get('approximate_presence_count'))
ch=get('/guilds/%s/channels'%G);cat={c['id']:c['name'] for c in ch if c['type']==4}
desde=(time.time()-14*86400)*1000; lim=(int(desde)-1420070400000)<<22
cs=[c for c in ch if c['type'] in(0,2,5) and int(c.get('last_message_id') or 0)>lim]
print('canales con algo en 14 dias',len(cs),'de',sum(c['type'] in(0,2,5) for c in ch))
def leer(c):
    out=[];b=''
    for _ in range(25):
        m=get('/channels/%s/messages?limit=100%s'%(c['id'],b))
        if not m:break
        out+=[x for x in m if int(x['id'])>lim]
        if len(m)<100 or int(m[-1]['id'])<=lim:break
        b='&before='+m[-1]['id']
    return c,out
with ThreadPoolExecutor(6) as ex: R=list(ex.map(leer,cs))
dia=defaultdict(lambda:[0,set()]);canal=[];aut=Counter();dias_de=defaultdict(set);nom={};hora=Counter();joins=Counter()
for c,ms in R:
    n=0;q=set()
    for m in ms:
        a=m['author'];t=dt.datetime.fromisoformat(m['timestamp']).astimezone(ET)
        if m['type']==7: joins[t.date().isoformat()]+=1;continue
        if a.get('bot') or m['type'] not in(0,19):continue
        n+=1;q.add(a['id']);nom[a['id']]=a['username'];aut[a['id']]+=1;d=t.date().isoformat();dias_de[a['id']].add(d)
        dia[d][0]+=1;dia[d][1].add(a['id']);hora[t.hour]+=1
    canal.append((n,len(q),c['name'],cat.get(c.get('parent_id'),'')))
mem={};rol={r['id']:r['name'] for r in get('/guilds/%s/roles'%G)}
aft='0'
while True:
    m=get('/guilds/%s/members?limit=1000&after=%s'%(G,aft))
    if not m:break
    for x in m: mem[x['user']['id']]=x
    aft=m[-1]['user']['id']
    if len(m)<1000:break
STAFF=[i for i,n in rol.items() if any(k in n for k in('Directiva','Capit','Guardi','Staff','Aspirante','Organizador','Equipo','Crew UL','Host','Jurado'))]
js=Counter()
for x in mem.values():
    if not x['user'].get('bot'): js[dt.datetime.fromisoformat(x['joined_at']).astimezone(ET).date().isoformat()]+=1
print('\ndia        msgs gente entraron(siguen)')
for d in sorted(dia): print(d,dt.date.fromisoformat(d).strftime('%a'),dia[d][0],len(dia[d][1]),js[d])
print('\ncanales:');[print(x) for x in sorted(canal,reverse=True)[:16]]
print('\npersonas que escribieron 14d',len(aut),'| 3+ dias distintos',sum(len(v)>=3 for v in dias_de.values()),'| 1 solo dia',sum(len(v)==1 for v in dias_de.values()))
print('horas ET',hora.most_common(8))
st={u for u,x in mem.items() if any(r in STAFF for r in x['roles']) and not x['user'].get('bot')}
tot=sum(aut.values())
print('personas con rol de staff/equipo',len(st),'| escribieron en 14d',len(st&set(aut)),'| msgs de staff %d de %d'%(sum(aut[u] for u in st),tot))
for r in STAFF:
    q={u for u,x in mem.items() if r in x['roles'] and not x['user'].get('bot')}
    if q: print('  ',rol[r],len(q),'activos 3+ dias:',sum(len(dias_de[u])>=3 for u in q),'| escribieron:',sum(u in aut for u in q))
print('\nstaff mas presente');[print('  ',nom[u],aut[u],'msgs',len(dias_de[u]),'dias') for u in sorted(st&set(aut),key=lambda u:(-len(dias_de[u]),-aut[u]))[:16]]
print('rol Dinamicas',sum('1579303994860511352' in x['roles'] for x in mem.values()),'| Cyphers',sum('1582279605757149255' in x['roles'] for x in mem.values()),'| Juegos ULAYA',sum('1582279607032225872' in x['roles'] for x in mem.values()),'| faltan elegir',sum('1582279602288726116' in x['roles'] for x in mem.values()))
