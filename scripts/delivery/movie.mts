import { spawn, execFileSync } from 'node:child_process'
import { pipeline } from 'node:stream/promises'
import { join, resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import { mixStems, atomic } from '../../src/film/delivery/package'
import { frameBytes, validateFrames, type Frame } from './resume.mts'
import type { Delivery } from '../../src/film/delivery/plan'

// Consume only an index just verified by resume. Keep the pipe bounded
// and verify each PNG again when it is about to enter the encoder.
export async function movie(
  root: string,
  d: Delivery,
  cache: string,
  frames: Frame[],
  out: string,
) {
  return encodeMovie(d, cache, frames, out, mixStems(root, d))
}

export async function encodeMovie(
  d: Pick<Delivery, 'length' | 'film'>,
  cache: string,
  frames: Frame[],
  out: string,
  mix?: { bytes: Buffer },
) {
  validateFrames(frames, d.length)
  mkdirSync(out)
  const audio = resolve(out, 'mix.wav'),
    video = resolve(out, 'film.mp4')
  if (mix) atomic(audio, mix.bytes)
  const child = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-n',
      '-f',
      'image2pipe',
      '-framerate',
      String(d.film.fps),
      '-c:v',
      'png',
      '-i',
      'pipe:0',
      ...(mix ? ['-i', audio, '-c:a', 'aac', '-b:a', '192k'] : []),
      '-c:v',
      'libx264',
      '-crf',
      '15',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      video,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const exit = new Promise<void>((ok, fail) => {
    child.on('error', fail)
    child.on('close', (code) =>
      code === 0 ? ok() : fail(Error('Encoder failed: ' + code)),
    )
  })
  async function* stream() {
    for (const f of frames) yield frameBytes(cache, f)
  }
  await Promise.all([exit, pipeline(stream(), child.stdin)])
  const info = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-count_frames',
        '-show_entries',
        'stream=codec_type,nb_read_frames,duration,width,height',
        '-of',
        'json',
        video,
      ],
      { encoding: 'utf8' },
    ),
  )
  const v = info.streams.find(
    (s: { codec_type: string }) => s.codec_type === 'video',
  )
  const a = info.streams.find(
    (s: { codec_type: string }) => s.codec_type === 'audio',
  )
  if (
    Number(v?.nb_read_frames) !== d.length ||
    v.width !== d.film.width ||
    v.height !== d.film.height ||
    (mix && !(Math.abs(a?.duration - d.length / d.film.fps) <= 1 / d.film.fps))
  )
    throw Error('Decoded movie does not match program')
  atomic(join(out, 'decode.json'), JSON.stringify(info, null, 2))
  return info
}
