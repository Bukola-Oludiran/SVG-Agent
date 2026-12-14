import {
  existsSync,
  readFileSync,
  writeFileSync,
  lstatSync,
  mkdirSync,
  renameSync,
  realpathSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { digest } from '../../project/exchange'
import { hash } from '../../project/schema'
import { frameSample, maxAudioBytes, pcm16 } from '../audio'
import { compileDelivery, manifest, type Assets, type Delivery } from './plan'

export const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
export function atomic(file: string, bytes: string | Buffer) {
  const tmp = join(dirname(file), randomUUID() + '.part')
  writeFileSync(tmp, bytes, { flag: 'wx' })
  renameSync(tmp, file)
}
function local(root: string, name: string) {
  const file = join(root, name)
  if (!existsSync(file)) throw Error('Missing package file ' + name)
  if (
    !lstatSync(file).isFile() ||
    realpathSync(file) !== join(realpathSync(root), name)
  )
    throw Error('Expected a local regular file')
  return file
}
function blob(root: string, key: string, ext: '.wav' | '.json') {
  const file = local(root, hash.parse(key) + ext)
  if (lstatSync(file).size > (ext === '.wav' ? maxAudioBytes : 16000000))
    throw Error('Oversize package file')
  const bytes = readFileSync(file)
  if (digest(bytes) !== key) throw Error('Media hash mismatch ' + key)
  return bytes
}
export function openPackage(root: string) {
  const m = manifest.parse(readJson(local(root, 'manifest.json')))
  const assets: Assets = new Map()
  for (const ref of [
    ...m.scenes.map((s) => s.pin),
    ...m.reels.flatMap((r) => r.shots.flatMap((s) => (s.pin ? [s.pin] : []))),
  ])
    if (!assets.has(ref.hash))
      assets.set(ref.hash, JSON.parse(blob(root, ref.hash, '.json').toString()))
  const d = compileDelivery(m, assets)
  if (
    readFileSync(local(root, 'revision.sha256'), 'utf8').trim() !== d.revision
  )
    throw Error('Revision mismatch')
  for (const stem of m.stems) validateWave(d, blob(root, stem.hash, '.wav'))
  return d
}
function validateWave(d: Delivery, bytes: Buffer) {
  const reader = pcm16(bytes, 48000)
  if (
    reader.channels !== 2 ||
    reader.frames !== frameSample(d.length, 48000, d.film.fps)
  )
    throw Error('Expected full-length stereo stems on the program clock')
  return reader
}
export function savePackage(
  root: string,
  d: Delivery,
  wav: (hash: string) => Buffer,
) {
  mkdirSync(root)
  const refs = new Set([
    ...d.manifest.scenes.map((s) => s.pin.hash),
    ...d.library.map((s) => s.pin.hash),
  ])
  for (const key of refs) {
    const bytes = JSON.stringify(d.assets.get(key))
    if (digest(bytes) !== key) throw Error('Bad catalog content')
    atomic(join(root, hash.parse(key) + '.json'), bytes)
  }
  for (const key of new Set(d.manifest.stems.map((s) => s.hash))) {
    const bytes = wav(key)
    if (digest(bytes) !== key) throw Error('Bad stem hash')
    validateWave(d, bytes)
    atomic(join(root, hash.parse(key) + '.wav'), bytes)
  }
  atomic(join(root, 'manifest.json'), JSON.stringify(d.manifest, null, 2))
  atomic(join(root, 'revision.sha256'), d.revision + '\n')
  return openPackage(root)
}
export function repack(root: string, out: string, d = openPackage(root)) {
  return savePackage(out, d, (key) => blob(root, key, '.wav'))
}
// Recovery can add an absent object, never overwrite an existing file.
export function restoreStem(root: string, source: string) {
  const m = manifest.parse(readJson(local(root, 'manifest.json')))
  const bytes = readFileSync(source),
    key = digest(bytes)
  if (!m.stems.some((s) => s.hash === key)) throw Error('No matching stem pin')
  writeFileSync(join(root, key + '.wav'), bytes, { flag: 'wx' })
  return key
}
export function mixStems(root: string, d: Delivery) {
  if (!d.manifest.stems.length) return
  const samples = frameSample(d.length, 48000, d.film.fps)
  if (samples * 4 + 44 > maxAudioBytes)
    throw Error('Playback mix exceeds 64 MiB. Split into reels.')
  const mix = new Float64Array(samples * 2)
  let sourceBytes = 0
  for (const s of d.manifest.stems) {
    const bytes = blob(root, s.hash, '.wav'),
      r = validateWave(d, bytes)
    sourceBytes += bytes.length
    if (!s.mute)
      for (let i = 0; i < samples; i++) {
        mix[i * 2]! += s.gain * r.read(i, 0)
        mix[i * 2 + 1]! += s.gain * r.read(i, 1)
      }
  }
  const bytes = Buffer.alloc(44 + samples * 4)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(2, 22)
  bytes.writeUInt32LE(48000, 24)
  bytes.writeUInt32LE(192000, 28)
  bytes.writeUInt16LE(4, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(samples * 4, 40)
  let peak = 0
  for (let i = 0; i < mix.length; i++) {
    const value = Math.round(mix[i]!)
    if (value > 32767 || value < -32768) throw Error('Clipped mix')
    peak = Math.max(peak, Math.abs(value))
    bytes.writeInt16LE(value, 44 + i * 2)
  }
  validateWave(d, bytes)
  return {
    bytes,
    report: {
      sourceBytes,
      samples,
      peak: peak / 32768,
      hash: digest(bytes),
      bytes: bytes.length,
    },
  }
}
