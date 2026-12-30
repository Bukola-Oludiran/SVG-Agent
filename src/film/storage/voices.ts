/** Dialogue masters are ordinary catalog files. Frame requests carry only the choice. */
import type {Catalog} from './catalog.ts'
import type {Snapshot,Tree} from './model.ts'

export async function saveRecordings(db:Catalog,tree:Tree,dirs:string[]){
  const {recordings}=await import('../../../examples/life/farewell/recordings.mts')
  if(!dirs.includes('Voices'))dirs.push('Voices')
  let added=0
  for(const {sheet,bytes} of Object.values(recordings())){
    const path='Voices/'+sheet.id+'.wav'
    const file=tree.get(path)
    if(file){
      if(file.hash!==sheet.hash||!('blocks' in file))throw Error('Voice file mismatch at '+path)
      continue
    }
    tree.set(path,db.store([bytes]))
    added++
  }
  return added
}

/** Reopen a complete scene without materializing any of its generated drawings. */
export function recordingSources(db:Catalog,snapshot:Snapshot){
  const files=new Map<string,Buffer>()
  if(!snapshot.doc.directories.includes('signal'))return files
  for(const [key,file] of snapshot.tree){
    const name=/^Voices\/([A-Za-z][A-Za-z0-9_.-]{0,47}\.wav)$/.exec(key)?.[1]
    if(!name)continue
    if(!('blocks' in file)||files.size>=3)throw Error('Invalid voice file '+key)
    files.set('examples/life/farewell/voices/'+name,db.bytes(file,24*1024*1024))
  }
  return files
}
