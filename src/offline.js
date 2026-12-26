import {solve,sweep} from '../model.js'
import {design} from '../design.js'
import {validate} from '../study.js'
import tracks from '../instruments/motion.json'
export function compute(path,d){
 if(path==='solve')return solve(d)
 if(path==='sweep')return sweep(d)
 if(path==='design')return design(d.settings,d.options)
 if(path==='study')return validate(d,()=>tracks)
 throw Error('Reconnect for this operation.')
}
