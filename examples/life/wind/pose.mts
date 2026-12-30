/** Minimal entry point for a saved Studio drawing, also in the source kit. */
import {windingCommand} from '../../../src/tools/winding-cli.ts'

const [source,out,width='1920']=process.argv.slice(2)
if(!source||!out)throw new Error('Use pose.mts saved.json new-folder [width]. Use check instead of a folder to check the grip.')
const selection:Record<string,string>=out==='check'?{source,width,check:'true'}:{source,width,out}
console.log(JSON.stringify(windingCommand('clock',selection),null,2))
