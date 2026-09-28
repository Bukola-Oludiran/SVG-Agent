/** Node adapter. Browser builds alias this module to a preloaded ArrayBuffer font adapter. */
import * as opentypeNs from 'opentype.js'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const opentype = ((opentypeNs as {default?:unknown}).default??opentypeNs) as {loadSync(path:string):unknown}
const directory=join(dirname(fileURLToPath(import.meta.url)),'fonts')
export const vendoredFontPath=(file:string):string=>join(directory,file)
export const loadVendoredFont=(file:string):unknown=>opentype.loadSync(vendoredFontPath(file))
