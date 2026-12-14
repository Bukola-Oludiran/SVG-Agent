import { readFile, realpath, stat, mkdir, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { parseFilm, type FilmProject } from '../src/film/core'
import {
  maxAudioBytes,
  mediaHash,
  recipeSchema,
  mixSound,
  type FilmAudio,
} from '../src/film/audio'

export async function attachSound(film: FilmProject, path: string) {
  const root = await realpath(dirname(path))
  const { sources, ...plan } = recipeSchema.parse(
    JSON.parse(await readFile(path, 'utf8')),
  )
  const audio: FilmAudio = { ...plan, sources: [], media: [] }
  let size = 0
  for (const { file, ...ref } of sources) {
    if (isAbsolute(file) || !file.toLowerCase().endsWith('.wav'))
      throw Error('Expected relative WAV file: ' + file)
    const full = await realpath(resolve(root, file)),
      rel = relative(root, full)
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
      throw Error('Media must stay inside the recipe folder')
    const info = await stat(full)
    if (!info.isFile() || info.size > maxAudioBytes)
      throw Error('Invalid audio file: ' + file)
    const bytes = await readFile(full),
      hash = mediaHash(bytes)
    if (!audio.media.some((m) => m.hash === hash)) {
      size += bytes.length
      if (size > maxAudioBytes) throw Error('Audio media exceed 64 MiB')
      audio.media.push({ hash, wav: bytes.toString('base64') })
    }
    audio.sources.push({ ...ref, hash })
  }
  return parseFilm({ ...film, audio })
}

export function toWav(mix: {
  left: Float32Array
  right: Float32Array
  report: { sampleRate: number; samples: number }
}) {
  const { samples, sampleRate } = mix.report
  const b = Buffer.alloc(44 + 4 * samples)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(2, 22)
  b.writeUInt32LE(sampleRate, 24)
  b.writeUInt32LE(sampleRate * 4, 28)
  b.writeUInt16LE(4, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples * 4, 40)
  for (let i = 0; i < samples; i++) {
    b.writeInt16LE(mix.left[i]! * 32768, 44 + i * 4)
    b.writeInt16LE(mix.right[i]! * 32768, 46 + i * 4)
  }
  return b
}
export async function writeSound(film: FilmProject, out: string) {
  const a = film.audio!
  const mixed = mixSound(film, a)
  const directory = join(out, 'audio')
  await mkdir(directory)
  for (const m of a.media)
    await writeFile(
      join(directory, m.hash + '.wav'),
      Buffer.from(m.wav, 'base64'),
      { flag: 'wx' },
    )
  const { media, sources, ...timeline } = a
  const recipe = {
    ...timeline,
    sources: sources.map(({ hash, ...ref }) => ({
      ...ref,
      file: 'audio/' + hash + '.wav',
    })),
  }
  await writeFile(join(out, 'sound.json'), JSON.stringify(recipe, null, 2), {
    flag: 'wx',
  })
  await writeFile(join(out, 'mix.wav'), toWav(mixed), { flag: 'wx' })
  await writeFile(
    join(out, 'audio-report.json'),
    JSON.stringify(mixed.report, null, 2),
    { flag: 'wx' },
  )
  if (mixed.report.clipped)
    console.warn('Audio clipped samples: ' + mixed.report.clipped)
  return mixed.report
}
