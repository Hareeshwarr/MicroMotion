# blender -b -t 2 -P artwork/library.py
from pathlib import Path
exec(Path('artwork/capsule.py').read_text().split('# machined rear')[0])
S.cycles.samples=9
S.cycles.max_bounces=4
S.render.resolution_x=840
S.render.resolution_y=456
S.render.image_settings.file_format='WEBP'
S.render.image_settings.quality=91
S.render.image_settings.color_mode='RGBA'
S.camera.location=(-31,-62,15);aim(S.camera)
white=material('ceramic',(.76,.76,.76),.24,.23)
smoke=material('silicon',(.21,.21,.21),.35,.65)
def box(x,y,z,l,w,h,a,be=.12):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 o=b.context.object;o.dimensions=(l,w,h)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(a,be)
def path(points,rad,a):
 c=b.data.curves.new('profile','CURVE');c.dimensions='3D';c.bevel_depth=rad;c.bevel_resolution=5;c.use_fill_caps=True
 s=c.splines.new('POLY');s.points.add(len(points)-1)
 for p,u in zip(s.points,points):p.co=(*u,1)
 o=b.data.objects.new('tube',c);S.collection.objects.link(o);c.materials.append(a)
def spiral(x,x1,R,turns,r,a,phase=0):
 n=int(100*turns)
 path([(x+(x1-x)*t/n,R*m.cos(phase+turns*t*m.tau/n),R*m.sin(phase+turns*t*m.tau/n)) for t in range(n+1)],r,a)
def save(key,scale,roll=0):
 S.camera.data.ortho_scale=scale
 aim(S.camera);S.camera.rotation_euler.rotate_axis('Z',m.radians(roll))
 S.render.filepath=os.getcwd()+'/public/models/'+key+'.webp'
 b.ops.render.render(write_still=True)
 for o in list(S.objects):
  if o.type in ['MESH','CURVE']:b.data.objects.remove(o,do_unlink=True)
def head(x,r):
 cyl(x,r,4,alu,.28);sphere(x-1.95,r*.98,graphite).scale.x=.65
 for i in [-1.85,-1.55,.8,1.1,1.75]:ring(x+i,r-.015,.073,chrome)
 cyl(x+1.4,r+.025,.48,black);cyl(x+2,r*.86,.7,graphite)
 for i in range(18):
  a=i*m.pi/9;box(x-.24,r*m.cos(a),r*m.sin(a),1.49,.11,.11,smoke,.04)
head(-8.2,2.5)
cyl(-5.72,1.85,1.3,chrome)
spiral(-5.2,11,2.05,3.65,.56,alu,1.8)
spiral(-5.2,11,2.05,3.65,.595,chrome,1.8)
ring(-5.1,1.72,.41,alu)
save('helix',28,-12)
# MEMS opposing jaws
for j in [-1,1]:
 box(-4.7,0,j*2.3,11,2.25,1.25,alu)
 for i in range(15):
  x=-9+.58*i+.27*j
  box(x,0,j*.81,.22,1.94,2.12,chrome,.045)
 for k in [1,-1]:
  box(-2.4,0,j*3.36+k*.28,12,1.2,.22,smoke,.04)
 box(1.5,0,j*2.65,3,2.5,2.5,graphite,.24)
 box(5.35,0,j*2.28,6.8,1.7,.97,alu).rotation_euler.y=j*.15
 box(9.45,0,j*1.46,3.5,1.86,.74,chrome)
 for k in range(9):box(8.1+.33*k,0,j*1.04,.18,1.65,.19,smoke,.05)
 for x in [.72,2.2]:
  o=cyl(x,.44,2.7,chrome);o.rotation_euler=(m.pi/2,0,0);o.location.z=j*2.6
box(-10,0,0,2.7,3.7,8.1,graphite)
for i in range(8):box(-10,-1.87,i-3.5,1.65,.11,.51,chrome,.05)
save('gripper',29,-15)
# Janus sphere, one half coated
def particle(r,a,bmat):
 for sign,mat in [(-1,a),(1,bmat)]:
  o=sphere(0,r,mat)
  for v in o.data.vertices:
   if sign*v.co.x<0:v.co.x=0
 ring(0,r,.048,chrome)
particle(4.6,chrome,white)
for i in range(1,401):
 x=-i/400;r=m.sqrt(1-x*x);angle=i*2.39996
 o=box(4.59*x,4.59*r*m.cos(angle),4.59*r*m.sin(angle),.26,.26,.26,alu,.105)
save('janus',21,-27)
# segmented soft catheter with braided tendon sleeve
for i in range(12):
 x=-10+i*1.81;z=.025*x*x-1.18;rot=-m.atan(.05*x)
 for dx,r,w,a in [(0,1.74,1.38,white),(.82,1.61,.74,smoke),(.581,1.75,.118,chrome)]:
  o=cyl(x+dx,r,w,a,.09);o.location.z=z+.05*x*dx;o.rotation_euler.y+=rot
for j in [-1,1]:
 for n in range(5):
  pts=[]
  for i in range(220):
   x=i/10-10.6;t=x*.74*j+n*1.257
   pts.append((x,1.76*m.cos(t),.025*x*x-1.18+1.76*m.sin(t)))
  path(pts,.05,chrome)
o=sphere(-10.55,1.57,graphite);o.location.z=1.6
save('catheter',28,-12)
# acoustic microcup
cyl(0,4.1,6,graphite,.35)
for i in range(13):ring(-2.7+i*.45,4.05,.17,alu)
for i in range(8):ring(-3.05-i*.08,4.15-i*.11,.15,chrome)
cyl(-3.15,3.33,.55,black)
sphere(-3.27,2.88,lens).scale.x=.34
for i in range(4):ring(3+i*.23,3.95-.31*i,.24,alu)
save('acoustic',20,-21)
# magnetic roller
cyl(0,4.2,6,graphite,.26)
for i in range(16):ring(-2.45+.325*i,4.19,.096,alu)
for j in [-1,1]:
 cyl(3.05*j,4.45,.68,chrome,.14)
 cyl(3.3*j,4.04,.37,graphite)
 for r in [3.96,3.4,2.2,1.2]:ring(3.54*j,r,.085,alu)
 cyl(3.5*j,1.17,.5,alu)
 for i in range(12):
  t=m.pi*i/6;o=cyl(3.51*j,.406,.08,black);o.location.y=2.85*m.cos(t);o.location.z=2.85*m.sin(t)
save('roller',20,-11)
particle(4.5,black,alu)
for i in range(12):
 x=-i*.36;ring(x,m.sqrt(4.5**2-x*x),.052,chrome)
save('light',21,24)
# artificial flagellar tail
sphere(-6,2.54,smoke).scale.x=1.88
for i in range(7):ring(-7.7+i*.45,2.55*m.sqrt(1-((i*.45-1.7)/4.8)**2),.115,chrome)
for i in range(5):
 path([(-2.8+k*.058,.59*m.cos(k*.038+i*1.257),(.65+.004*k)*m.sin(k*.042)+.37*m.sin(i*1.257+k*.038))for k in range(243)],.102,alu)
save('biohybrid',28,21)
# banded electrokinetic rod
cyl(0,2.08,18,smoke);sphere(-9,2.08,alu);sphere(9,2.08,graphite)
for i in range(6):
 x=i*3-7.5;cyl(x,2.16,2.78,alu if i%2 else graphite)
 for n in [-1,1]:ring(x+n*1.29,2.15,.067,chrome)
save('electric',28,-10)
# nanoscale tracer
sphere(0,3.36,smoke)
for i in range(278):
 x=1-2*i/278;r=m.sqrt(1-x*x);t=i*2.39996
 a=Vector((x,r*m.cos(t),r*m.sin(t)))
 path([a*3.35,a*4.16],.074,alu)

 b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.31,location=a*4.28);finish(chrome if i%3 else white)
save('tracer',21)
# magnetic bead train
for i in range(7):
 x=-9+3*i;z=1.12*m.sin(i*1.05)
 o=sphere(x,1.56,alu if i%2 else graphite);o.location.z=z
 o=ring(x,1.55,.056,chrome);o.location.z=z
save('chain',27,-20)
