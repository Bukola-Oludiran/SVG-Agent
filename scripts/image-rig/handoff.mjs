// Use the same shot compiler as film.sh. Resolve TypeScript imports only while
// loading the engine, then leave Node's normal resolution in place.
import { registerHooks } from 'node:module'
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (/\.m?ts$/.test(context.parentURL) && specifier.startsWith('.') && !/\.\w+$/.test(specifier)) {
      try { return next(specifier + '.ts', context) }
      catch (error) {
        if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
        return next(specifier+'/index.ts',context)
      }
    }
    return next(specifier, context)
  },
})
async function load() {
  try {
    return {
      ...await import('../shot-handoff.mts'),
      ...await import('../../src/project/artwork.ts'),
      ...await import('../../src/motion/core.ts'),
      ...await import('../../src/film/core.ts'),
    }
  } finally { hooks.deregister() }
}
export const { buildShot, inspectSvg, compileMotion, evaluateFilm, parseFilm } = await load()
