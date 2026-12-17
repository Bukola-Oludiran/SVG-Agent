import { readFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { traceDesign,selected,palette,views } from './design.mjs'
import { createScene,casts } from './acting.mjs'
import { drawing } from '../../../scripts/image-rig/surfaces.mjs'
import { sha256 } from '../../../scripts/image-rig/release.mjs'

export function makePlan(job){
  const source=sha256(selected())
  const accepted=JSON.parse(readFileSync(join(job,'job.json')))
  if(accepted.source.sha256!==source)throw Error('Use the selected booth design')
  const trace=sha256(readFileSync(join(job,'traces/sheet/static.svg')))
  const {parts,hashes}=traceDesign()
  const {groups,tree,shot,exposures,motion}=createScene(parts)
  const point=(target,...local)=>({target,local})
  const points={table:point('desk',677,836),base:point('drink',677,836),
    handle:point('drink',555,750),palm:point('wrist',415,797),
    foot:point('drink',677,831),support:point('catcher',1090,758)}
  return {source,trace,groups,cuts:casts,points,
    contacts:[{start:0,end:70,a:'table',b:'base'},{start:65,end:106,a:'handle',b:'palm'},
      {start:97,end:144,a:'foot',b:'support'}],
    design:{palette,proportions:{skullHeight:300,upperArm:192,forearm:192,eyeRadius:41,handlePost:30},
      landmarks:{views,fields:['nearEye','farEye','bridge','jaw','mouth'],cutoutHashes:hashes,shoulder:[270,558]},
      redraws:['Jaw, fringe and nose across the far eye','Eye apertures, gaze and speech shapes',
        'Sleeve bends and wrist overlap','Empty, wrapping, hooked and releasing hand','Mug and receiving palm','Studio and console']},
    edit:{turn:{layer:'features',tracks:['phones-x'],start:17,end:23,delay:4},
      grip:{layer:'grip',start:65,end:106,from:'wrapped',to:'hook'}},
    binding:{version:1,motionUnits:'document',geometry:sha256(drawing(1000,groups)),tree,shot,motion,exposures,
      brief:'Night Shift · Silent acting study\n\nNia hears a request during the late broadcast. She glances over, turns and blinks. Coffee? She lifts the mug by its loop, waits for a colleague to take the weight and lets go. Protect the rim, liquid level and shoulder. The second take delays the face turn four frames and hooks the thumb over the handle.'}}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log(JSON.stringify(makePlan(process.argv[2])))
