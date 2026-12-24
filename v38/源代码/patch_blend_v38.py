
from pathlib import Path
import bpy,hashlib,json
R=Path(__file__).resolve().parent
p=Path(bpy.data.filepath)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
assert sha(p)=='999090a8b5962d9c4755b716a7b4177a98190c49230a5f129c801b40237c2fe8'
spec=json.loads((R/'v38-rear-path-spec.json').read_text('utf8'))
name=spec['name'];assert name not in bpy.data.objects
before={o.name:(tuple(tuple(t) for t in o.matrix_world),o.data.name if o.data else None,tuple(s.material.name if s.material else None for s in o.material_slots)) for o in bpy.data.objects}
verts=[];faces=[]
for tri in sum(spec['triangles'],[]):
 faces.append(tuple(range(len(verts),len(verts)+3)));verts+=tri
m=bpy.data.meshes.new('MESH_'+name);m.from_pydata(verts,[],faces);m.update()
m.materials.append(bpy.data.materials['MAT_Road_Path'])
m.materials.append(bpy.data.materials['MAT_Trim_Concrete'])
obj=bpy.data.objects.new(name,m)
coll=bpy.data.collections.new('V38_主教后步道');bpy.context.scene.collection.children.link(coll);coll.objects.link(obj)
obj['evidence']='User-confirmed three-corridor cross section; Google/Esri model registration; photo-estimated width; exact east joint to V37 model T-apron.'
obj['authoring_units']='local engineering meters (X east, Y north, Z up)'
uv=m.uv_layers.new(name='UVMap')
for i,f in enumerate(m.polygons):
 mat=0 if i<len(spec['triangles'][0]) else 1
 f.material_index=mat
 for li in f.loop_indices:
  x,y,z=m.vertices[m.loops[li].vertex_index].co
  uv.data[li].uv=(x/3.2,(y if mat==0 else z)/3.2)
assert len(m.polygons)==sum(map(len,spec['triangles'])) and len(m.vertices)==len(verts)
bpy.context.view_layer.update()
after={o.name:(tuple(tuple(t) for t in o.matrix_world),o.data.name if o.data else None,tuple(s.material.name if s.material else None for s in o.material_slots)) for o in bpy.data.objects if o!=obj}
assert before==after
f=R/'yangtze_east_campus_v38.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(f),compress=True,relative_remap=False)
info={'base_blend_sha256':sha(p),'v38_blend_sha256':sha(f),'untouched_object_transform_data_material':len(before),'added_object':name,'matched_spec_triangles':len(m.polygons),'blend_size':f.stat().st_size}
(R/'v38-blend-audit.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n','utf8')
print('V38_BLEND_AUDIT',json.dumps(info,ensure_ascii=False),flush=True)

