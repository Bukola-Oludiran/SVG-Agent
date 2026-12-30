/** CLI for the portable source kit. The installed SVG Agent command is
 * construct travel kingfisher followed by the same flags. */
import {travelCommand} from '../../../src/tools/travel-cli.ts'
const flags:Record<string,string>={}
const args=process.argv.slice(2)
for(let i=0;i<args.length;i++){
  const k=args[i]!
  if(!k.startsWith('--')||k.length<3)throw Error('Choose --frame <row> or --source <recipe> and --out <new folder>')
  const next=args[i+1]
  if(Object.hasOwn(flags,k.slice(2)))throw Error('Specify '+k+' once')
  flags[k.slice(2)]=next&&!next.startsWith('--')?args[++i]!:'true'
}
console.log(JSON.stringify(travelCommand('kingfisher',flags),null,2))
