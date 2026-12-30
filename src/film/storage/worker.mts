import {rebuild,type Batch} from '../../../examples/life/storage.mts'
process.on('message',async (batch:Batch)=>{
  try{
    const files=await rebuild(batch)
    process.send!({files})
  }catch(e){process.send!({error:e instanceof Error?e.message:String(e)})}
  finally{global.gc?.()}
})
