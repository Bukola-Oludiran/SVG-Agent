import {type Action} from '../block.mts'
import {swing,type ArcChoice} from '../../../src/motion/acting/arcs.ts'
import {type XY,offset,from,times,smooth,lerp} from '../../../src/motion/acting/score.ts'
export const name='Arcs'
export function apply(rows:Action[],rule:ArcChoice){
 function bow(channel:'glove'|'shoulder'|'air',start:number,finish:number,angle:number,ease=.73){
    const a:XY=rows[start]![channel],b:XY=rows[finish]![channel]
    for(let i=start+1;i<finish;i++){
       const t=(i-start)/(finish-start),q=lerp(t,smooth(t),ease)
       const chord=offset(a,times(from(b,a),q))
       // Keep the smaller counter-moves and the drop from the impact chart.
       const delta=from(swing(a,b,angle,t,q,rule),chord)
       const d=rows[i]!
       d[channel]=offset(d[channel],delta)
    }
 }
 bow('air',0,16,-16,0)
 bow('glove',0,21,-53)
 bow('glove',29,36,35)
 bow('glove',55,71,-78)
 bow('glove',83,95,65)
 bow('shoulder',0,28,51)
 bow('shoulder',46,53,48)
 bow('shoulder',53,74,-58)
 bow('shoulder',82,96,-56)
}
