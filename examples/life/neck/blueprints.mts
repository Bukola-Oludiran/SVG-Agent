/** Use the existing character plans. No camera angles, poses or rendered paths are stored here. */
import {oru} from '../../construction/performance/render.mts'
import {portrait} from '../../construction/performance/players.mts'
import {writeFileSync} from 'node:fs'
const f=oru()
const or=[{type:'head',id:'oru',...f.face,color:f.color,rotate:[0,0,0],bust:false}]
const am=portrait('ama',[0,0,0]).items
writeFileSync(process.argv[2]!,JSON.stringify({oru:or,ama:am})+'\n')
