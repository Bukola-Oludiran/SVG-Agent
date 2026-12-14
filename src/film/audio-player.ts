import { mixSound, type FilmAudio, type MixTiming } from './audio'
import type { FilmProject } from './core'

// Only an explicit user gesture can unlock sound. All other consumers,
// including the frame grabber and HyperFrames, can seek without audio devices.
export function audioPlayer(
  film: FilmProject,
  audio: FilmAudio,
  timing?: MixTiming,
) {
  let context: AudioContext | undefined, buffer: AudioBuffer | undefined
  let source: AudioBufferSourceNode | undefined
  let offset = 0,
    started = 0,
    rate = 1,
    request = 0,
    enabled = false
  function stop() {
    source?.stop()
    source?.disconnect()
    source = undefined
  }
  async function enable(value: boolean) {
    const current = ++request
    enabled = false
    stop()
    if (!value) return
    const ctx = (context ??= new AudioContext({ sampleRate: audio.sampleRate }))
    await ctx.resume()
    if (current !== request) return
    if (!buffer) {
      const { left, right } = mixSound(film, audio, timing)
      buffer = ctx.createBuffer(2, left.length, audio.sampleRate)
      buffer.getChannelData(0).set(left)
      buffer.getChannelData(1).set(right)
    }
    enabled = true
  }
  function start(seconds: number, speed: number) {
    if (!enabled || source || !buffer || !context || seconds >= buffer.duration)
      return
    source = context.createBufferSource()
    source.buffer = buffer
    rate = speed
    offset = seconds
    started = context.currentTime
    source.playbackRate.value = rate
    source.connect(context.destination)
    source.start(started, seconds)
  }
  return {
    enable,
    start,
    stop,
    get time() {
      return source && context
        ? offset + (context.currentTime - started) * rate
        : undefined
    },
    destroy() {
      request++
      enabled = false
      stop()
      if (context) void context.close()
      context = undefined
      buffer = undefined
    },
  }
}
