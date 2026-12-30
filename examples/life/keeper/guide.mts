import {guides} from './traces.mts'
import {writeFileSync} from 'node:fs'
if(!process.argv[2])throw Error('Supply a new guide file')
writeFileSync(process.argv[2],JSON.stringify(guides())+'\n',{flag:'wx'})
