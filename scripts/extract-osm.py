"""공개 Geofabrik PBF에서 실제 고촌읍 경계·형상을 추출한다. API 호출 없음.
사용: .venv/bin/python scripts/extract-osm.py /tmp/gochon-south-korea.osm.pbf
필요: osmium, shapely
"""
import sys, json, math, hashlib
from pathlib import Path
from datetime import datetime, timezone
import osmium
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import polygonize, unary_union

ROOT = Path(__file__).resolve().parents[1]
PBF = Path(sys.argv[1])
BOUNDS = (126.708, 37.557, 126.858, 37.672)
view = box(*BOUNDS)
origin = [126.7702, 37.6013]

class Relations(osmium.SimpleHandler):
    def __init__(self):
        super().__init__(); self.items=[]; self.boundary=None
    def relation(self,r):
        t=dict(r.tags)
        if t.get('name')=='고촌읍' and t.get('boundary')=='administrative':
            self.boundary={'id':r.id,'tags':t,'members':[(m.ref,m.role) for m in r.members if m.type=='w']}
        if t.get('type')=='multipolygon' and any(k in t for k in ['water','waterway','landuse','natural','building']):
            self.items.append({'id':r.id,'tags':t,'members':[(m.ref,m.role) for m in r.members if m.type=='w']})

relations=Relations(); relations.apply_file(str(PBF))
if not relations.boundary: raise RuntimeError('고촌읍 행정경계가 없어 추출을 중단합니다.')
boundary_ids={x[0] for x in relations.boundary['members']}

class Ways(osmium.SimpleHandler):
    def __init__(self):
        super().__init__(); self.ways={}; self.points=[]
    def node(self,n):
        if n.tags.get('railway')=='station' and view.contains(Point(n.location.lon,n.location.lat)):
            self.points.append({'id':n.id,'tags':dict(n.tags),'coord':[n.location.lon,n.location.lat]})
    def way(self,w):
        try: pts=[(n.lon,n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(pts)<2: return
        if w.id in boundary_ids or (max(p[0] for p in pts)>=BOUNDS[0] and min(p[0] for p in pts)<=BOUNDS[2] and max(p[1] for p in pts)>=BOUNDS[1] and min(p[1] for p in pts)<=BOUNDS[3]):
            self.ways[w.id]={'id':w.id,'tags':dict(w.tags),'coords':pts}

ways=Ways(); ways.apply_file(str(PBF),locations=True,idx='flex_mem')

# 수면 relation이 시야 밖까지 이어져도 전체 member로 닫힌 링을 구성한 후 자른다.
needed=set()
for r in relations.items:
    if any(i in ways.ways for i,_ in r['members']):
        needed.update(i for i,_ in r['members'] if i not in ways.ways)
class MissingWays(osmium.SimpleHandler):
    def way(self,w):
        if w.id not in needed: return
        try: pts=[(n.lon,n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        ways.ways[w.id]={'id':w.id,'tags':dict(w.tags),'coords':pts}
if needed: MissingWays().apply_file(str(PBF),locations=True,idx='flex_mem')

def relation_polygon(r):
    rings={role:list(polygonize([LineString(ways.ways[i]['coords']) for i,kind in r['members'] if kind==role and i in ways.ways])) for role in ['outer','inner','']}
    outer=unary_union([p.buffer(0) for p in rings['outer']+rings['']])
    return outer.difference(unary_union([p.buffer(0) for p in rings['inner']])).buffer(0)

boundary=relation_polygon(relations.boundary)
if boundary.is_empty: raise RuntimeError('경계 폴리곤 조립 실패')

def project(p): return [round((p[0]-origin[0])*111320*math.cos(math.radians(origin[1])),2),round(-(p[1]-origin[1])*111320,2)]
def polys(g):
    if g.geom_type=='Polygon': yield g
    elif hasattr(g,'geoms'):
        for x in g.geoms: yield from polys(x)
def lines(g):
    if g.geom_type=='LineString': yield g
    elif hasattr(g,'geoms'):
        for x in g.geoms: yield from lines(x)
def polydata(p): return {'ring':[project(c) for c in list(p.exterior.coords)[:-1]],'holes':[[project(c) for c in list(h.coords)[:-1]] for h in p.interiors]}

out={'meta':{'origin':origin,'bounds':BOUNDS,'source':'OpenStreetMap / Geofabrik','sourceURL':'https://download.geofabrik.de/asia/south-korea-261127.osm.pbf','snapshot':'2026-11-27','extractedAt':datetime.now(timezone.utc).isoformat(),'boundaryId':relations.boundary['id'],'license':'ODbL-1.0','overpassAttemptsInPreviousRun':2,'overpassSucceeded':False,'note':'이전 Overpass 요청 2회 후 파일 미생성. 추가 API 요청 없이 공개 PBF를 행정경계로 잘라 사용.'},'boundary':[polydata(p) for p in polys(boundary)],'buildings':[],'roads':[],'water':[],'landuse':[],'railway':[],'poi':[]}

consumed=set()
features=[]
for r in relations.items:
    if any(i in ways.ways for i,_ in r['members']):
        p=relation_polygon(r)
        if not p.is_empty and p.intersects(view):
            features.append((r['id'],r['tags'],p,'relation'))
            consumed.update(i for i,_ in r['members'])
for w in ways.ways.values():
    t=w['tags']; pts=w['coords']
    if w['id'] not in consumed and len(pts)>3 and pts[0]==pts[-1] and any(k in t for k in ['building','landuse','natural','water','leisure']):
        features.append((w['id'],t,Polygon(pts).buffer(0),'way'))
    if 'highway' in t or 'railway' in t or ('waterway' in t and pts[0]!=pts[-1]):
        g=LineString(pts)
        if 'waterway' in t:
            width=55 if t['waterway']=='canal' else 5
            features.append((w['id'],{'natural':'water',**t},g.buffer(width/111320/2),'way'))
        if g.intersects(boundary):
            kind='roads' if 'highway' in t else 'railway' if 'railway' in t else None
            if kind:
                for seg in lines(g.intersection(boundary)):
                    if len(seg.coords)>1: out[kind].append({'id':w['id'],'tags':t,'points':[project(c) for c in seg.coords]})

for id,t,g,typ in features:
    if 'building' in t: kind='buildings'; clip=boundary
    elif t.get('natural')=='water' or 'water' in t or 'waterway' in t: kind='water'; clip=view
    elif 'landuse' in t or t.get('natural') in ['wood','scrub','grassland','wetland'] or 'leisure' in t: kind='landuse'; clip=boundary
    else: continue
    if not g.intersects(clip): continue
    for p in polys(g.intersection(clip)):
        if p.area<1e-10: continue
        out[kind].append({'id':id,'osmType':typ,'tags':t,**polydata(p.simplify(0.000001,preserve_topology=True))})
for p in ways.points:
    if boundary.covers(Point(p['coord'])): out['poi'].append({**p,'point':project(p['coord'])})

digest=hashlib.sha256()
with PBF.open('rb') as f:
    for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
out['meta']['pbfSha256']=digest.hexdigest()
path=ROOT/'data/gochon.json'; path.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print(json.dumps({'boundary':relations.boundary['tags'],'counts':{k:len(out[k]) for k in ['buildings','roads','water','landuse','railway','poi']},'bytes':path.stat().st_size,'poi':out['poi']},ensure_ascii=False,indent=2))
