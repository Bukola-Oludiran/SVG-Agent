// Structured path commands → an SVG `d` string. The LLM emits typed commands
// with normalized points; this serializes them after a normalized→pixel
// conversion (injected so callers control the coordinate map). No raw `d`
// strings ever originate from the model.

import type { PathCmd } from '../ir/types'
import type { Vec2 } from '../coords/space'
import { fmt } from '../coords/mat'

type Convert = (p: Vec2) => Vec2

function formatPoint(p: Vec2, conv: Convert, places: number): string {
  const q = conv(p)
  return `${fmt(q.x, places)} ${fmt(q.y, places)}`
}

export function commandsToD(commands: PathCmd[], conv: Convert, places = 3): string {
  const pt = (p: Vec2) => formatPoint(p, conv, places)
  const parts: string[] = []
  for (const cmd of commands) {
    switch (cmd.op) {
      case 'M':
        parts.push(`M ${pt(cmd.to)}`)
        break
      case 'L':
        parts.push(`L ${pt(cmd.to)}`)
        break
      case 'C':
        parts.push(`C ${pt(cmd.c1)} ${pt(cmd.c2)} ${pt(cmd.to)}`)
        break
      case 'Q':
        parts.push(`Q ${pt(cmd.c)} ${pt(cmd.to)}`)
        break
      case 'Z':
        parts.push('Z')
        break
    }
  }
  return parts.join(' ')
}
