/** Portable entry point for a saved pose. The full CLI uses the same
 * validator, contact checks, renderer and output files. */
import {handoffCommand} from '../../../src/tools/handoff-cli.ts'
const [source,out,width='1920',...extra]=process.argv.slice(2)
if(!source||!out||extra.length)throw Error('Use pose.mts frame.json new_folder [width]')
console.log(handoffCommand('key',{source,out,width}))
