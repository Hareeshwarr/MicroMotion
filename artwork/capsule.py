"""Studio lighting and section projection. Run from project root with Blender 4.3 in background mode."""
import bpy as b,math as m,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.engine='CYCLES'
S.cycles.samples=24
S.cycles.use_denoising=False
S.render.film_transparent=True
S.render.resolution_x=1620
S.render.resolution_y=720
S.render.image_settings.file_format='PNG'
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
world=b.data.worlds.new('Studio');S.world=world;world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.19,.2,.23,1)
def aim(o):o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(-22,-66,0))
S.camera=b.context.object;aim(S.camera)
S.camera.data.type='ORTHO';S.camera.data.ortho_scale=26.1
def light(pos,p,size,width,col=(1,1,1)):
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;aim(o);o.data.energy=p;o.data.shape='RECTANGLE';o.data.size=size;o.data.size_y=width;o.data.color=col
light((-4,-10,19),6300,34,5)
light((-18,-6,8),1400,6,14,(.84,.9,1))
light((7,9,9),7100,33,4)
light((0,3,-13),2200,24,2,(.88,.94,1))
light((3,-22,-6),950,36,2)
light((18,-6,4),2000,6,9,(1,.79,.58))
light((-10,-15,6),620,16,1.5)
def material(name,color,rough=.24,metal=1):
 a=b.data.materials.new(name);a.use_nodes=True
 t=a.node_tree.nodes.get('Principled BSDF').inputs;t['Base Color'].default_value=(*color,1);t['Roughness'].default_value=rough;t['Metallic'].default_value=metal
 return a
alu=material('titanium',(.47,.495,.53),.29);chrome=material('polished',(.67,.69,.71),.135)
graphite=material('graphite',(.056,.06,.066));black=material('black',(.009,.011,.014),.32,.65)
copper=material('enamel',(.94,.25,.053),.245,.92)
gold=material('contacts',(.95,.51,.15))
orange=material('insulation',(.9,.135,.012),.29,.24)
lens=material('optics',(.007,.018,.032),.12,.42)
def finish(a,bev=0):
 o=b.context.object;o.data.materials.append(a)
 if bev:
  v=o.modifiers.new('bevel','BEVEL');v.width=bev;v.segments=4
 for p in o.data.polygons:p.use_smooth=len(p.vertices)<=4
 if bev:o.modifiers.new('normal','WEIGHTED_NORMAL')
 return o
def cyl(x,r,w,a,bev=.04):
 b.ops.mesh.primitive_cylinder_add(vertices=128,radius=r,depth=w,location=(x,0,0),rotation=(0,m.pi/2,0));return finish(a,bev)
def ring(x,r,w,a):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=128,minor_segments=14,location=(x,0,0),rotation=(0,m.pi/2,0));return finish(a)
def sphere(x,r,a):
 b.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=80,radius=r,location=(x,0,0));return finish(a)
# machined rear channel, stepped seals, coil pack
def backplate(radius,start,end,a):
 verts=[(x,radius*m.cos(i*.01*m.pi),radius*m.sin(i*.01*m.pi)) for i in range(start,end+1) for x in [-7.45,7.45]]
 mesh=b.data.meshes.new('housing');mesh.from_pydata(verts,[],[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)])
 o=b.data.objects.new('housing',mesh);S.collection.objects.link(o);mesh.materials.append(a)
 for p in mesh.polygons:p.use_smooth=True
 o.modifiers.new('wall','SOLIDIFY').thickness=.12
backplate(5.36,-57,57,graphite)
for j in [-1,1]:
 backplate(5.48,j*57-1,j*57+1,chrome)
 for x,r,w,a in [(7.54,5.46,.56,alu),(8.02,5.44,.4,black),(8.13,5.49,.11,copper),(7.79,5.48,.09,chrome),(7.05,4.94,.72,graphite),(6.63,4.57,.25,chrome),(6.46,4.23,.15,black),(6.32,3.93,.22,graphite)]:
  cyl(x*j,r,w,a,.035)
 # domed caps cut off at seal
 o=sphere(7.5*j,5.49,alu)
 for v in o.data.vertices:
  if j*v.co.x<0:v.co.x=0
 for x in [8.56,8.74]:ring(x*j,5.36,.046,graphite)
 ring(8.96*j,5.235,.086,chrome)
# top of left lens
for x,r,w,a in [(-12.22,2.99,.59,graphite),(-12.55,2.65,.26,chrome),(-12.68,2.46,.22,black),(-12.79,2,.11,graphite)]:
 cyl(x,r,w,a,.095)
ring(-12.83,1.91,.056,copper)
sphere(-12.82,1.74,lens).scale.x=.17
cyl(0,1.03,15,chrome)
cyl(-3.53,3.94,5.44,black)
for j in range(30):ring(-6.08+j*.175,4.09,.0885,copper)
for x in [-6.24,-.84]:
 cyl(x,4.38,.17,graphite);ring(x,4.32,.048,chrome)
cyl(-.61,3.54,.32,alu);cyl(-.38,3.14,.19,graphite)
cyl(5.8,3.44,.92,black);cyl(5.4,3.3,.21,copper);cyl(5.2,2.74,.21,alu)
for j in range(5):ring(4.08+j*.225,1.72,.09,chrome)
for j in range(12):
 a=j*m.pi/6
 o=cyl(6.13,.176,.18,gold);o.location.y=3.68*m.cos(a);o.location.z=3.68*m.sin(a)
for z in [-4.82,4.82]:
 o=cyl(0,.116,14.55,chrome);o.location.z=z;o.location.y=-1.4
base=list(S.objects)
for x,r,w,a in [(2.17,2.78,3.19,alu),(.55,2.8,.2,chrome),(.78,2.81,.18,black),(1.06,2.81,.29,copper),(1.26,2.81,.08,black),(3.49,2.81,.23,graphite),(3.75,2.78,.22,chrome)]:
 cyl(x,r,w,a)
for x in [1.53,1.65,3.12,3.24]:ring(x,2.761,.04,graphite)
for key in ['case','piston']:
 for o in S.objects:
  if o.type=='MESH':o.hide_render=(o in base)!=(key=='case')
 S.render.filepath=os.path.abspath('artwork/'+key+'.png')
 b.ops.render.render(write_still=True)
