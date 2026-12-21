/** Rebuild the editable studies from the same poses as plates 08–14.
 * The separate final illustration, key-flight.json, is art directed. */
import {resolve,join} from 'node:path'
import {writeFileSync,mkdirSync} from 'node:fs'
import {type ConstructionPlan,fitConstruction} from '../../../src/construction'
import {oruBody,mannequin,forearmExample,legExample,lens,reaching} from './poses'
import {partStudy} from './studies'
const output=resolve(process.argv[2]||'out/figure-workshop')
mkdirSync(output,{recursive:true})
const figure=(id:string,p:ConstructionPlan,frame=true)=>{
  const plan=frame?fitConstruction(p,.124):p
  writeFileSync(join(output,id+'.json'),JSON.stringify(plan,null,2)+'\n')
}
const arm={raise:{elevation:155,plane:14},swivel:47,bend:33,pronation:62}
figure('oru-neck',lens({...oruBody(),head:[45,-17,2],twist:-7,ribTilt:6,
  story:'Follow the turn of the head from the notch up to the base of the skull.'},-23,6,.72))
figure('raised-arm',lens(reaching('female',15,146),25,-9,.82))
figure('arm-forward',lens(reaching('male',78,111),135,9,.78))
figure('overhead',lens(reaching('male',25,163,{head:[17,-22,0],rightArm:arm,
  story:'Lift both arms. Keep the two sides of the rib cage together.'}),-25,-7,.851))
for(const template of ['female','male'] as const)
  figure('adult-'+template,lens(mannequin(template),-30,4,.75))
figure('pelvic-basin',lens(mannequin('neutral',{hipTilt:11,pelvicPitch:14,twist:-15,
   story:'Look down into the rim and locate the leg sockets beneath it.'}),-32,21,.735))
figure('forearm-roll',lens(forearmExample(96),-17,12,.755))
figure('knee-bend',lens(legExample(102),57,5,.756))
figure('palm-arc',partStudy('hand',0),false)
figure('foot-base',partStudy('foot',1),false)

