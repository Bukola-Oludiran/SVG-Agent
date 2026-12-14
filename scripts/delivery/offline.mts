import { join } from 'node:path'
import { readFileSync, readdirSync, mkdirSync, lstatSync } from 'node:fs'
import { digest } from '../../src/project/exchange'
import {
  mixStems,
  atomic,
  repack,
  openPackage,
  readJson,
} from '../../src/film/delivery/package'
import { fingerprint, type Delivery } from '../../src/film/delivery/plan'
import { playerBundle } from './render.mts'

function template(name: string, data: unknown) {
  return readFileSync(
    new URL('./' + name + '.html', import.meta.url),
    'utf8',
  ).replace('__DATA__', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
}
export function library(d: Delivery) {
  return template('library', {
    title: d.film.title,
    revision: d.revision,
    library: d.library,
    scenes: d.manifest.scenes.map(({ id, pin }) => ({ id, pin })),
    stems: d.manifest.stems,
    art: Object.fromEntries(d.assets),
    chunks: d.chunks,
  })
}
function checks(root: string) {
  const source = join(root, 'source')
  if (!lstatSync(source).isDirectory())
    throw Error('Expected a local source directory')
  const paths = [
    ...readdirSync(root).filter(
      (s) => s !== 'source' && s !== 'checksums.json' && s !== '.DS_Store',
    ),
    ...readdirSync(source)
      .filter((s) => s !== '.DS_Store')
      .map((s) => 'source/' + s),
  ].sort()
  return paths.map((file) => {
    const path = join(root, file)
    if (!lstatSync(path).isFile()) throw Error('Nonportable dependency')
    return { file, hash: digest(readFileSync(path)) }
  })
}
export async function pack(root: string, out: string) {
  mkdirSync(out)
  const d = repack(root, join(out, 'source'))
  const mix = mixStems(root, d)
  if (mix) atomic(join(out, 'mix.wav'), mix.bytes)
  const bundle = (await playerBundle()).replace(/<\/script/gi, '<\\/script')
  const page = template('player', {
    film: d.film,
    transitions: d.manifest.transitions,
    length: d.length,
    mix: !!mix,
  }).replace('__BUNDLE__', () => bundle)
  atomic(join(out, 'index.html'), page)
  atomic(join(out, 'library.html'), library(d))
  atomic(join(out, 'film.json'), JSON.stringify(d.film))
  atomic(
    join(out, 'credits.json'),
    JSON.stringify(
      {
        revision: d.revision,
        mix: mix?.report,
        assets: Array.from(d.assets.values(), (a) => ({
          id: a.id,
          version: a.version,
          provenance: a.provenance,
          reuse: a.reuse,
        })),
        stems: d.manifest.stems,
      },
      null,
      2,
    ),
  )
  atomic(join(out, 'checksums.json'), JSON.stringify(checks(out), null, 2))
  return verify(out)
}
export function verify(root: string) {
  const list = checks(root)
  if (!lstatSync(join(root, 'checksums.json')).isFile())
    throw Error('Nonportable checksum file')
  const files = readJson(join(root, 'checksums.json'))
  if (fingerprint(files) !== fingerprint(list))
    throw Error('Package checksum mismatch')
  const source = join(root, 'source')
  const d = openPackage(source)
  const mix = mixStems(source, d)
  if (mix && digest(readFileSync(join(root, 'mix.wav'))) !== mix.report.hash)
    throw Error('Playback mix mismatch')
  if (fingerprint(readJson(join(root, 'film.json'))) !== fingerprint(d.film))
    throw Error('Stale compiled film')
  return {
    revision: d.revision,
    frames: d.length,
    files: list.length,
    digest: fingerprint(list),
    mix: mix?.report,
  }
}
