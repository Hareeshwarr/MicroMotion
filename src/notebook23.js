import {specification} from './batch-core.js'
export function notebook(job,runner){
 const spec=specification(job)
 const markdown=text=>({cell_type:'markdown',metadata:{},source:[text]})
 const code=text=>({cell_type:'code',metadata:{},execution_count:null,outputs:[],source:text.split(/(?<=\n)/)})
 return {nbformat:4,nbformat_minor:4,metadata:{kernelspec:{name:'python3',display_name:'Python 3',language:'python'}},cells:[
  markdown('# MicroMotion · '+job.robot+' design search\n\n'+spec.count.toLocaleString('en-US')+' candidates × '+spec.draws+' matched draws. This is a reduced-order simulation. It does not predict clinical performance.\n\nChoose an available runtime in **Runtime → Change runtime type** and review any costs. Run all cells. The last cell writes a JSON file and links back to MicroMotion for a fresh 16,384-pair audit. The link includes the numeric settings in its URL fragment. Keep it private if your settings are sensitive.'),
  code('import importlib.util\nif importlib.util.find_spec("jax") is None:\n    raise RuntimeError("Choose a Colab runtime with JAX installed, or install JAX for your device first.")\n'+runner),
  code("spec = json.loads('"+JSON.stringify(spec)+"')\nprint('JAX', jax.__version__, '·', jax.default_backend())\nresult = run(spec)\nsave_result(result)")
 ]}
}
