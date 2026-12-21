import {draft,draw,type State} from './instrument'
export type Request={state:State;key:string;preview:boolean;rough:boolean}
export type Reply={key:string;preview:boolean;drawing?:ReturnType<typeof draw>;diagram?:ReturnType<typeof draft>;error?:string}
self.onmessage=({data:{state,key,preview,rough}}:MessageEvent<Request>)=>{
  const send=(r:Reply)=>self.postMessage(r)
  try{
    send(preview?{key,preview,diagram:draft(state)}:{key,preview,drawing:draw(state,rough)})
  }catch(err){
    send({key,preview,error:err instanceof Error?err.message:String(err)})
  }
}
