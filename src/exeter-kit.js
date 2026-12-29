import {offerEvidence} from './investigations.js'
import {chart} from './atlas-plots.js'
export const mjxml=p=>`<mujoco model="Capsule">
  <option timestep="0.0001" gravity="0 0 0" integrator="implicitfast"/>
  <worldbody>
    <body name="shell">
      <joint name="x" type="slide" axis="1 0 0" frictionloss="${p.mu*.013*9.81}" solreffriction=".0005 1"/>
      <geom type="capsule" fromto="-.008 0 0 .008 0 0" size=".005" mass=".01" contype="0" conaffinity="0"/>
      <body name="slider">
        <joint name="q" type="slide" axis="1 0 0" limited="true" range="-.02 .0015" stiffness="${p.k}" damping=".22" solreflimit=".001 1"/>
        <geom type="sphere" size=".003" mass=".003" contype="0" conaffinity="0"/>
      </body>
    </body>
  </worldbody>
</mujoco>`
export function script(p){
 return `"""MicroMotion two-slider cross-check. SI units, stationary wall. No device I/O."""
import csv
import math
import mujoco as mj
xml = """
${mjxml(p)}
"""
model = mj.MjModel.from_xml_string(xml)
data = mj.MjData(model)
with open('mujoco-shell.csv','x',newline='') as f:
    writer = csv.writer(f)
    writer.writerow(['time_s','position_mm'])
    for i in range(20001):
        if i%20==0:
            writer.writerow([i/10000, float(data.qpos[0])*1000])
        if i<20000:
            data.qfrc_applied[1] = ${p.drive/1000}*math.sin(2*math.pi*${p.f}*data.time)
            mj.mj_step(model,data)
`
}
export function parse(text){
 const rows=text.trim().split(/\r?\n/)
 if(rows.shift().trim()!=='time_s,position_mm'||rows.length<3||rows.length>50000)throw Error('Use time_s,position_mm with 3–50,000 samples.')
 let last=-Infinity
 const result=rows.map(s=>{
 const cells=s.split(',')
 if(cells.length!==2||cells.some(v=>!v.trim()||!Number.isFinite(+v)||Math.abs(+v)>1e8)||+cells[0]<=last)throw Error('Check numeric values and increasing timestamps.')
 last=+cells[0];return cells.map(Number)
 })
 return result.map(([t,x])=>[t-result[0][0],x-result[0][1]])
}
export function pair(ref,obs){
 let j=1
 const errors=[],end=Math.min(ref.at(-1)[0],obs.at(-1)[0])
 for(const [t,x] of obs){
 if(t>end)break
 while(ref[j][0]<t)j++
 const [a,y]=ref[j-1],[b,z]=ref[j]
 errors.push(x-(y+(t-a)*(z-y)/(b-a)))
 }
 if(errors.length<3)throw Error('Need three observed points in the common interval.')
 return {end,n:errors.length,rmse:Math.sqrt(errors.reduce((s,v)=>s+v*v,0)/errors.length),bias:errors.reduce((s,v)=>s+v,0)/errors.length}
}
const repos=[
 ['Build','KiCad/kicad-source-mirror','FreeCAD/FreeCAD','odriverobotics/ODrive','platformio/platformio-core'],
 ['Boot','zephyrproject-rtos/zephyr','espressif/esp-idf','micro-ROS/micro_ros_setup','ros-controls/ros2_control'],
 ['See','realsenseai/librealsense','opencv/opencv','ultralytics/ultralytics','isl-org/Open3D'],
 ['Move','ros2/ros2','ros-navigation/navigation2','moveit/moveit2','PX4/PX4-Autopilot'],
 ['Learn','google-deepmind/mujoco','isaac-sim/IsaacLab','Genesis-Embodied-AI/Genesis','huggingface/lerobot']
]
export function kit(p,save){
 const $=id=>document.getElementById(id)
 const guidance={
 Build:'FreeCAD can model a camera bracket. Use KiCad for a custom board and PlatformIO for firmware. ODrive is specific to compatible motor systems.',
 Boot:'Choose firmware for the board first. ESP-IDF targets Espressif hardware. Zephyr supports several embedded platforms. Add micro-ROS and ros2_control when the rig needs ROS interfaces.',
 See:'The downloadable tracker uses OpenCV. Depth cameras and Open3D can add spatial measurements after calibration. YOLO requires suitable training data and a licence check.',
 Move:'ROS 2 can timestamp multiple measurement streams. Nav2, MoveIt and PX4 address mobile navigation, manipulation and flight, respectively. Those are outside this axial rig.',
 Learn:'MuJoCo runs the independent mechanical check. Isaac Lab, Genesis and LeRobot are options for separate learning experiments after validation of the observations and task.'
 }
 $('repoList').innerHTML=repos.map(([name,...items])=>'<details><summary>'+name+'</summary><p>'+guidance[name]+'</p>'+items.map(r=>'<a target="_blank" rel="noopener" href="https://github.com/'+r+'">'+r+'</a><br>').join('')+'</details>').join('')
 $('mjParams').textContent=p.f+' Hz · '+p.drive+' mN · '+p.k+' N/m · μ '+p.mu+' · wall off'
 $('mj').onclick=()=>save('capsule.py',script(p))
 const draw=chart($('pairGraph'),'Aligned position traces')
 let ref,obs,latest,revision=0,worker
 function resize(){
 if(latest)draw([{data:ref},{data:obs,signal:true,dashed:true}],{max:Math.max(ref.at(-1)[0],obs.at(-1)[0])})
 }
 function render(source){
 const stats=pair(ref,obs)
 latest={source,...stats}
 const gap=a=>a.slice(1).reduce((m,r,i)=>Math.max(m,r[0]-a[i][0]),0)
 $('pairMsg').textContent=source+' · Solid reference, dashed observation · '+stats.n+' points · RMSE '+stats.rmse.toFixed(3)+' mm · signed bias '+stats.bias.toFixed(3)+' mm · largest gap '+Math.max(gap(ref),gap(obs)).toFixed(3)+' s. Linear interpolation assumes a common start trigger. Review missing frames.'
 offerEvidence('pairMsg',$('pairMsg').textContent)
 resize()
 }
 $('cross').onclick=()=>{
 const id=++revision
 worker?.terminate()
 $('refFile').value=$('obsFile').value=''
 $('recordEvidence')?.remove();latest=null;draw([])
 $('pairMsg').textContent='Loading MuJoCo and running 20,000 steps…'
 $('pairMsg').scrollIntoView({block:'center'})
 worker=new Worker('/atlas-mj.js',{type:'module'})
 worker.onerror=()=>{if(id===revision)$('pairMsg').textContent='MuJoCo unavailable. Try the local script.'}
 worker.onmessage=({data})=>{
 if(id!==revision)return
 worker.terminate()
 if(data.error){$('pairMsg').textContent=data.error;return}
 ref=data.ref;obs=data.obs
 render('Simulation · contact solver vs MuJoCo '+data.version)
 latest.settings=p
 $('pairMsg').textContent+=' Final travel '+ref.at(-1)[1].toFixed(3)+' mm vs '+obs.at(-1)[1].toFixed(3)+' mm. Check how the models treat sliding friction and stop compliance before trusting either prediction.'
 }
 worker.postMessage(p)
 }
 const go=()=>{
 revision++
 $('refFile').value=$('obsFile').value=''
 ref=Array.from({length:501},(_,i)=>[i/250,i*.02+.35*Math.sin(i*.35)])
 obs=ref.filter((r,i)=>i%5===0).map(([t,y])=>[t,y*1.12])
 render('Synthetic · 12% scale error')
 }
 $('practicePair').onclick=go
 $('refFile').onchange=$('obsFile').onchange=async()=>{
 const id=++revision
 $('recordEvidence')?.remove();latest=null;draw([]);$('pairMsg').textContent='Choose both CSV files.'
 const files=[$('refFile'),$('obsFile')].map(c=>c.files[0])
 if(!files.every(Boolean))return
 try{
 if(files.some(f=>f.size>5000000))throw Error('Use files under 5 MB.')
 const arrays=await Promise.all(files.map(async f=>parse(await f.text())))
 if(id!==revision)return
 ;[ref,obs]=arrays;render('Imported files · origins unverified')
 }catch(e){if(id===revision)$('pairMsg').textContent=e.message}
 }
 return {resize,go,note:()=>latest}
}
