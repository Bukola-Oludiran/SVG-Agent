import {storageCommand} from '../src/film/storage/cli.ts'
const args=process.argv.slice(2)
async function run(){
  if(args[0]==='produce')return (await import('../examples/life/return/compact.mts')).produce(args.slice(1))
  return storageCommand(args)
}
await run().catch(e=>{
  console.error('error:',e instanceof Error?e.message:e)
  process.exitCode=1
})
