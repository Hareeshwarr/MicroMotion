// Presets change only the stated parameters, never the underlying solver.
export const kits={
 capsule:[['Shuttle · 1 g',{0:1}],['Shuttle · 3 g',{0:3}],['Soft spring · 30 N/m',{1:30}],['Stiff spring · 75 N/m',{1:75}],['Drive · 18 mN at 25 Hz',{3:25,4:18}]],
 helix:[['Compact propeller',{3:9,4:2}],['Wide propeller',{3:18,4:4}],['Low field · 3 mT',{1:3}],['Fast drive · 36 Hz',{0:36}]],
 gripper:[['Polymer · 3 GPa',{3:3}],['Aluminium · 70 GPa',{3:70}],['Silicon · 130 GPa',{3:130}],['Long flexure',{1:550,2:4}]],
 catheter:[['Compliant backbone',{2:90}],['Stiff backbone',{2:420}],['Long pull arm',{1:.9}]],
 tracer:[['Bare sphere',{1:0}],['Thin shell · 5 nm',{1:5}],['Thick shell · 40 nm',{1:40}]],
 janus:[['Short drive',{1:24,2:3}],['Long drive',{1:24,2:25}],['Large core',{3:320}]],
 roller:[['Low traction',{2:.25}],['High traction',{2:.85}],['Small roller',{1:2}]],
 acoustic:[['Negative contrast',{2:-.15}],['Positive contrast',{2:.15}],['Larger body',{1:7}]],
 chain:[['Short chain',{2:3}],['Long chain',{2:16}],['High moment',{1:90}]],
 light:[['Small absorber',{2:1}],['High mobility',{1:380}],['Low gradient',{0:60}]],
 biohybrid:[['Slow drive',{1:20}],['Fast drive',{1:80}],['Long decay',{2:32}]],
 electric:[['High mobility',{1:40}],['Low mobility',{1:8}],['Large shell',{2:5}]]
}
