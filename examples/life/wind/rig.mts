/** Measured set bounds for The First Tick. The shelf check uses the
 * entire bounding box including the rounded corner. */
import {type Mechanism,inspectWinding} from '../../../src/construction/winding/inspect.ts'
import {type Acting,perch,socket} from './score.mts'
export const station:Mechanism={
  socket,perch,shelf:{x:[1.634,3.933],z:[-1.285,-.24],thickness:.264},
  case:{start:.065,stop:1.07,radius:.6017}
}
export function inspect(scene:Acting,deep=true){return inspectWinding(scene,station,deep)}
