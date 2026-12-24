"""Build a reversible, additive rear footway and two landmarks from the exact V37 files."""
from pathlib import Path
import base64,copy,hashlib,json,math,re,struct,zlib
ROOT=Path(__file__).resolve().parent
BASE=Path(r'D:\GTA VI\历代版本\V37')
H37='d73bfd240df521800ab14b754d44d63775b69a167c32e65b56ee79ce0710c498'
G37='5b094a37d0a9de0fee0f71e2a716bd20c2bf8c9043e30d484323c0bcfb9ce873'
ID='V38_MainRear_SouthFootway'
def sha(s):return hashlib.sha256(s).hexdigest()
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).encode()
def match1(regex,raw):
 hits=list(re.finditer(regex,raw))
 assert len(hits)==1,regex
 return hits[0]
def replace1(s,a,b):
 assert s.count(a)==1, (a[:100],s.count(a))
 return s.replace(a,b,1)
def pad(data,byte=b'\0'):return data+byte*((-len(data))%4)
def sub(d,regex,v):
 m=match1(regex,d)
 return d[:m.start(1)]+v+d[m.end(1):]
def unb(x):return zlib.decompress(base64.b64decode(x))
def enc(x):return base64.b64encode(zlib.compress(x,9)).decode('ascii')
g=(BASE/'yangtze_east_campus_v37.glb').read_bytes()
h=(BASE/'preview_v37.html').read_bytes()
assert sha(h)==H37 and sha(g)==G37
assert struct.unpack_from('<4sII',g)==(b'glTF',2,len(g))
jlen,typ=struct.unpack_from('<I4s',g,12);assert typ==b'JSON'
j=json.loads(g[20:20+jlen]); j0=copy.deepcopy(j)
n,typ=struct.unpack_from('<I4s',g,20+jlen);assert typ==b'BIN\0' and len(g)==28+jlen+n
raw=g[28+jlen:];bn=bytearray(raw)
assert j['buffers'][0]['byteLength']==len(raw)
def acc(a):
 a=j['accessors'][a];v=j['bufferViews'][a['bufferView']]; k={'VEC3':3,'SCALAR':1}[a['type']];code={5126:'f',5125:'I',5123:'H'}[a['componentType']]
 o=v.get('byteOffset',0)+a.get('byteOffset',0)
 seq=memoryview(raw)[o:o+a['count']*k*struct.calcsize(code)].cast(code)
 return [tuple(seq[i:i+k]) for i in range(0,len(seq),k)]
def meshtris(primitive):
 points=acc(primitive['attributes']['POSITION']);inds=acc(primitive['indices'])
 return [[(points[inds[k+i][0]][0],-points[inds[k+i][0]][2],points[inds[k+i][0]][1]) for i in range(3)] for k in range(0,len(inds),3)]
assert j['nodes'][795]=={'mesh':258,'name':'ROAD_MainTower_South_Qujiang'}
prim=j['meshes'][258]['primitives'];assert [t['material'] for t in prim]==[166,0,61,38]
asphalt=[t for t in meshtris(prim[0]) if all(p[2]>=.075 for p in t)]
north=[t for t in meshtris(prim[2]) if all(abs(q[2]-.117)<1e-5 for q in t) and min(s[0] for s in t)<-115 and max(s[0] for s in t)>-250]
def intervals(t,y):
 xs=[]
 for (x0,y0,_),(x1,y1,_) in zip(t,t[1:]+t[:1]):
  if y0==y1:continue
  if min(y0,y1)<=y<=max(y0,y1):xs.append(x0+(y-y0)*(x1-x0)/(y1-y0))
 return min(xs) if len(xs)>=2 else None
def old_edge(y):
 xs=[]
 for t in asphalt:
  x=intervals(t,y)
  if x is not None and -121<x<-111:xs.append(x)
 assert xs, y
 return min(xs)
# Preserve aligned road and north footway; approx. 2.05 m smooth independent south footway.
# Terminal edge follows old T-apron free mesh perimeter, checked against the V37 GLB rather than guessed.
W=2.05
Y=73.13
wedges=[(-250.,73.22,.004),(-248.4,73.22,.117),(-218.,73.11,.117),(-191.5,73.02,.117),(-150.,72.99,.117),(-130.,73.04,.117),(-121.,Y,.117),(-118.2,Y,.117)]
joins=[[(x,y+W/2,z),(x,y-W/2,z)] for x,y,z in wedges]
# At 0.103m, only a 25mm feathered joint is allowed over old asphalt, with no deep overlay.
end=[(old_edge(y)+.025,y,.103) for y in (Y+W/2,Y-W/2)]
assert -117.8<end[0][0]<-115.3 and -116<end[1][0]<-113.7 and end[0][0]<end[1][0],end
joins.append(end)
A=[];S=[]
for (a,b),(d0,c) in zip(joins,joins[1:]):
 A += [[a,b,c],[a,c,d0]]
 # side face winding: outward on either side of independent walk.
 for u,v in ((d0,a),(b,c)):
  q=(u[0],u[1],-.044); r=(v[0],v[1],-.044)
  S += [[u,q,r],[u,r,v]]
for u,v in ((joins[0][0],joins[0][1]),(joins[-1][1],joins[-1][0])):
 q=(u[0],u[1],-.044);r=(v[0],v[1],-.044);S += [[u,q,r],[u,r,v]]
assert all(len(t)==3 for t in A+S)
def normal(t):
 a,b,c=t
 u=tuple(b[i]-a[i] for i in range(3));v=tuple(c[i]-a[i] for i in range(3))
 n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
 d=math.sqrt(sum(y*y for y in n)); assert d>1e-8
 return tuple(y/d for y in n)
assert all(normal(t)[2]>.997 for t in A)
def add(buf,ctype,kind,count,target,mm=None):
 o=len(bn);assert o%4==0;bn.extend(pad(buf))
 k=len(j['bufferViews']); j['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':len(buf),'target':target})
 n=len(j['accessors']);a={'bufferView':k,'componentType':ctype,'count':count,'type':kind}
 if mm:a['min'],a['max']=mm
 j['accessors'].append(a);return n
def trans(v):return (v[0],v[2],-v[1])
def make_primitive(ts,mat):
 from itertools import chain
 n=len(ts)*3
 p=[trans(v) for t in ts for v in t]
 norms=[trans(normal(t)) for t in ts for _ in t]
 uv=[(v[0]/3.2,1-v[1]/3.2 if mat==61 else 1-v[2]/3.2) for t in ts for v in t]
 mm=([min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)])
 pidx=add(struct.pack('<'+'f'*n*3,*chain.from_iterable(p)),5126,'VEC3',n,34962,mm)
 nidx=add(struct.pack('<'+'f'*n*3,*chain.from_iterable(norms)),5126,'VEC3',n,34962)
 uidx=add(struct.pack('<'+'f'*n*2,*chain.from_iterable(uv)),5126,'VEC2',n,34962)
 ii=add(struct.pack('<'+'H'*n,*range(n)),5123,'SCALAR',n,34963,([0],[n-1]))
 return dict(attributes={'POSITION':pidx,'NORMAL':nidx,'TEXCOORD_0':uidx},indices=ii,material=mat,mode=4)
nid=len(j['nodes']);mid=len(j['meshes'])
j['meshes'].append({'name':'MESH_'+ID,'primitives':[make_primitive(A,61),make_primitive(S,0)]})
j['nodes'].append({'name':ID,'mesh':mid})
si=j.get('scene',0);j['scenes'][si]['nodes'].append(nid)
j['buffers'][0]['byteLength']=len(bn)
for k in j0:
 if k in ('nodes','meshes','bufferViews','accessors'):
  assert j[k][:len(j0[k])]==j0[k],k
 elif k not in ('scenes','buffers'):
  assert j[k]==j0[k],k
assert j['scenes'][si]['nodes'][:-1]==j0['scenes'][si]['nodes'] and bn[:len(raw)]==raw
jb=pad(compact(j),b' ')
gl=struct.pack('<4sII',b'glTF',2,12+8+len(jb)+8+len(bn))+struct.pack('<I4s',len(jb),b'JSON')+jb+struct.pack('<I4s',len(bn),b'BIN\0')+bn
(ROOT/'yangtze_east_campus_v38.glb').write_bytes(gl)
config={'name':ID,'main_center_y':80.84,'north_center_y':88.8,'south_center_y':73.1,'width_m_est':2.05,'end_to_existing_t':end,'triangles':[A,S],'base_glb':G37}
(ROOT/'v38-rear-path-spec.json').write_text(json.dumps(config,ensure_ascii=False,indent=2)+'\n','utf8')
# Navigation height follows exact triangles on matching surfaces; collision arrays and route logic remain unchanged.
P=rb'<script id="campus-inline-model"[^>]*>([A-Za-z0-9+/=]+)</script>'
Q=rb'<script id="campus-inline-scripts"[^>]*>([^<]+)</script>'
mod=json.loads(match1(Q,h)[1]); original=mod.copy();assert unb(match1(P,h)[1])==g
ka='campus-inline/app';kn='campus-inline/walk-nav.js';app=unb(mod[ka]).decode();nav=unb(mod[kn]).decode()
const=compact([[[round(a,6) for a in p] for p in t] for t in A+north]).decode()
newnav='''// V38: actual model triangles for the rear Qujiang pedestrian surfaces.
const rearQujiangTriangles = '''+const+''';
function rearQujiangGround(x, y) {
  if (x < -250 || x > -114 || y < 71.5 || y > 90.1) return 0;
  let hi=0;
  for(const [[ax,ay,az],[bx,by,bz],[cx,cy,cz]] of rearQujiangTriangles) {
    const d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(d)<1e-8) continue;
    const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/d;
    const v=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/d;
    if(u>=-1e-7 && v>=-1e-7 && u+v<=1+1e-7) hi=Math.max(hi,az+u*(bz-az)+v*(cz-az));
  }
  return hi;
}
'''
nav=replace1(nav,'export function walkGround(x,z) {',newnav+'export function walkGround(x,z) {')
nav=replace1(nav,'let ground=pondSurface(x,z).ground;', 'let ground=Math.max(pondSurface(x,z).ground,rearQujiangGround(x,-z));')
app=replace1(app,'glb.byteLength !== 82344100','glb.byteLength !== '+str(len(gl)))
app=replace1(app,'const LANDMARKS = {','const LANDMARKS = {\n  gemflower: {pos:[325,127,-218],target:[268,7,-312],walk:[258,2.1,-320],walkYaw:Math.PI,walkPitch:0.05},')
v0='''  south_road: {
    pos: [-142, 177, 24],
    target: [-129, 6, -110],
    walk: [-167, 2.1, -89],
    walkYaw: -Math.PI / 2,
    walkPitch: 0.01,
  },'''
v1='''  south_road: {
    pos: [-198, 53, -17],
    target: [-172, 3.5, -99],
    walk: [-169, 2.217, -73.025],
    walkYaw: -Math.PI / 2,
    walkPitch: 0.01,
  },'''
app=replace1(app,v0.replace('\n','\r\n') if '\r\n' in app and v0 not in app else v0,v1)
app=replace1(app,'south_road: { pos: [-143, 234, 85], target: [-130, 6, -108] },','south_road: { pos: [-177, 82, 0], target: [-172, 3.5, -96] },\n  gemflower: {pos:[315,166,-158],target:[265,7,-315]},')
msg='''const LANDMARK_EVIDENCE = {
  south_road: '主教南侧 · 一条曲江路车行大道和两条步行小道。南侧浅灰步道按用户指正与双底图补齐；尺度为影像估计。',
  gemflower: '宝石花“一站式”学生社区 · 用户确认了这一组的名称；官网有实景，楼翼实际连通方式仍待核，未改模型。', '''
app=replace1(app,'const LANDMARK_EVIDENCE = {',msg.rstrip())
app=replace1(app,"const cut = ['tree_tunnel_v30'","const cut = ['south_road','gemflower','tree_tunnel_v30'")
# Landmark spelling is confirmed by user and school; no made-up plaques or building joins.
mod[ka]=enc(app.encode());mod[kn]=enc(nav.encode());assert all(mod[k]==v for k,v in original.items() if k not in (ka,kn))
out=sub(sub(h,P,enc(gl).encode()),Q,compact(mod))
out=replace1(out,b'Embedded GLB SHA-256: '+G37.encode(),b'Embedded GLB SHA-256: '+sha(gl).encode())
oldbtn='      <button data-view="south_road">主教南侧·曲江路</button>'.encode()
newbtn='      <button data-view="south_road">主教后方·曲江路和步道</button>\n      <button data-view="gemflower">宝石花社区</button>'.encode()
out=replace1(out,oldbtn,newbtn)
back=replace1(replace1(sub(sub(out,P,match1(P,h)[1]),Q,match1(Q,h)[1]),newbtn,oldbtn),b'Embedded GLB SHA-256: '+sha(gl).encode(),b'Embedded GLB SHA-256: '+G37.encode())
assert back==h
assert len(out)<20*1024**2
(ROOT/'preview_v38.html').write_bytes(out)
(ROOT/'app.v38.js').write_text(app,'utf8',newline='')
(ROOT/'walk-nav.v38.mjs').write_text(nav,'utf8',newline='')
audit={'base_html_sha256':H37,'base_glb_sha256':G37,'v38_html_sha256':sha(out),'v38_glb_sha256':sha(gl),'glb_bytes':len(gl),'html_bytes':len(out),'untouched_old_nodes':len(j0['nodes']),'untouched_old_meshes':len(j0['meshes']),'untouched_orig_BIN_bytes':len(raw),'new_object':ID,'footway_triangle_count':len(A),'curb_faces':len(S),'unchanged_modules':len(mod)-2,'retained_V37_tour_pond_SW_four_courts':True,'actual_mesh_derived_north_walk_nav_tris':len(north), 'east_joint':end}
(ROOT/'v38-build-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n','utf8')
print(json.dumps(audit,ensure_ascii=False))

