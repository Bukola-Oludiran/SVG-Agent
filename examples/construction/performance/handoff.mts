/** An original encounter for the character studies. The key hangs
 * over a cupped hand. Both eyes address a pin on that moving key. */
import {player,headDress,type Player} from './players.mts'
import {dress} from './wardrobe.mts'
import {messenger} from './courier.mts'
import {prepareDrawing,type ConstructionPlan} from '../../../src/construction'
import {figureItem,figurePose} from '../../../src/construction/pose'
import {handFrame} from '../../../src/construction/volume-read'
import {frame,add,sub,norm,dot,clamp,rad,X,Y,Z} from '../../../src/construction/space'
import {faceBeat} from '../../../src/construction/acting'
export function handoff(id:Player='ama',high=.475,twist=41){
 const root=player(id)
 const ratio=root.heads/6.203
 const pose=figurePose(root)
 const l=pose.limbs.left.arm.root,r=pose.limbs.right.arm.root
 const upper={handDetail:'full',spread:25,swing:13,pronation:0,wrist:[5,-12,6],
     reach:{target:add(l,[1.495,.229,1.123],ratio),pole:add(l,[1.242,-.92,.291],ratio)},
     hand:{spread:1.4,cup:.33,bends:[[7,9,2],[12,14,5],[18,21,9],[25,24,14]],thumb:[33,28,7,16]}}
 const other={handDetail:'full',pronation:71,wrist:[1,7,-14],swing:-13,
     reach:{target:add(r,[-.661,-1.173,.592],ratio),pole:add(r,[-1.31,-.632,-.324],ratio)},
     hand:{spread:1.036,cup:.18,bends:[[14,23,11],[17,28,11],[21,33,12],[28,39,18]],thumb:[16,26,18,21]}}
 const f=figureItem.parse({...root,
   head:[26,5,2.5],leftArm:upper,rightArm:other,
   face:{...root.face,...faceBeat({emotion:id==='ama'?'question':id==='miro'?'alarm':'smile',strength:.643})}})
 const rig=figurePose(f)
 const left=f.leftArm
 let best=0,bestDot=-Infinity
 // Choose a rotation of the forearm. Keep the fingers pointing away.
 for(let i=-180;i<180;i+=3){
   left.pronation=i
   const {point}=handFrame(f,rig,'left')
   const up=norm(sub(point(Z),point([0,0,0])))
   const read=dot(up,Y)+.401*dot(up,Z)
   if(read>bestDot){bestDot=read;best=i}
 }
 left.pronation=best
 const palm=handFrame(f,rig,'left').point([0,.49,.081])
 const goal=add(palm,[.021,high,.039])
 const pip=messenger([0,0,0],[-19+twist,4,19],1.06)
 const parts=prepareDrawing({items:pip},[]).board
 const end=parts.attachments.get('bit-1')!.get('origin')!.at
 Object.assign(pip[0]!,{at:sub(goal,end)})
 const eye=()=>frame(f.at,f.rotate,f.scale).point(figurePose(f).head.point([0,0,.341]))
 for(let j=0;j<5;j++){
   const h=figurePose(f).head,dir=norm(sub(goal,eye()))
   const depth=dot(dir,h.vector(Z))
   const az=Math.atan2(dot(dir,h.vector(X)),depth)/rad
   const el=Math.atan2(dot(dir,h.vector(Y)),depth)/rad
   f.head=[clamp(f.head[0]+.44*az,-69,69),clamp(f.head[1]-.44*el,-48,43),f.head[2]]
   if(Math.hypot(az,el)<13)break
 }
 f.face.lookAt={pin:'bit-1/origin',offset:[0,0,0]}
 f.story='Pip brings the key to the station. '+f.story
 const plan:ConstructionPlan={items:[...pip,f,...headDress(f,false),...dress(f)],layers:['ink'],
    camera:{projection:'perspective',azimuth:6,elevation:-3,fov:34},ink:'#191724',paper:'#ffffff',weight:.767,
    size:2300,spot:{pass:'contour',line:'brush',features:'portrait'}}
 return {plan,palm,goal,pronation:best}
}
