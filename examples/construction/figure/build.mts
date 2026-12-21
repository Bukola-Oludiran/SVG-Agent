/** Build a portable raised-arm viewer with no network dependencies.
 * Run node --import tsx examples/construction/figure/build.mts out/studio */
import {build,type Plugin} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {start,draft,draw} from './instrument'
const dir=dirname(fileURLToPath(import.meta.url))
const out=resolve(process.argv[2]||'out/studio')
mkdirSync(out,{recursive:true})
// Study never contains text outlines. Fail closed if a future Study emits one.
const onlyPaths: Plugin = {
  name: 'study-paths',
  setup(api) {
    api.onResolve({ filter: /^\.\/font-loader$/ }, (a) =>
      a.importer.endsWith('/type/glyphs.ts') ? { path: a.path, namespace: 'path-art' } : null,
    )
    api.onLoad({ filter: /.*/, namespace: 'path-art' }, () => ({
      contents:
        "export function loadVendoredFont(){throw Error('Text outlines are unavailable in path studies')} export const vendoredFontPath=loadVendoredFont",
    }))
  },
}
async function bundle(name: string) {
  const result = await build({
    entryPoints: [join(dir, name + '.ts')],
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    bundle: true,
    write: false,
    plugins: [onlyPaths],
    minify: true,
    legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  return result.outputFiles[0]!.text
}

const [worker,app]=await Promise.all([bundle('worker'),bundle('studio')])
const assets={worker,start,diagram:draft(start),drawing:draw(start,false)}
const file=join(out,'Figure Studio.html')
const read=(name:string)=>readFileSync(join(dir,'studio.'+name),'utf8')
const page=read('html')
 .replace('/*STYLE*/',()=>read('css'))
 .replace('/*DATA*/',()=>JSON.stringify(assets).replace(/</g,'\\u003c'))
 .replace('/*APP*/',()=>app.replace(/<\/script/gi,'<\\/script'))
writeFileSync(file,page)
console.log('Wrote',file,Buffer.byteLength(page),'bytes',assets.drawing.count,'ink paths')
