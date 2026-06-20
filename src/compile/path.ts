// Structured path commands → an SVG `d` string. The LLM emits typed commands
// with normalized points; this serializes them after a normalized→pixel
// conversion (injected so callers control the coordinate map). No raw `d`
// strings ever originate from the model.

import type { PathCmd } from '../ir/types'
import type { Vec2 } from '../coords/space'
import { fmt } from '../coords/mat'

type Convert = (p: Vec2) => Vec2

function pt(p: Vec2, conv: Convert): string {
  const q = conv(p)
  return `${fmt(q.x)} ${fmt(q.y)}`
}

export function commandsToD(commands: PathCmd[], conv: Convert): string {
  const parts: string[] = []
  for (const cmd of commands) {
    switch (cmd.op) {
      case 'M':
        parts.push(`M ${pt(cmd.to, conv)}`)
        break
      case 'L':
        parts.push(`L ${pt(cmd.to, conv)}`)
        break
      case 'C':
        parts.push(`C ${pt(cmd.c1, conv)} ${pt(cmd.c2, conv)} ${pt(cmd.to, conv)}`)
        break
      case 'Q':
        parts.push(`Q ${pt(cmd.c, conv)} ${pt(cmd.to, conv)}`)
        break
      case 'Z':
        parts.push('Z')
        break
    }
  }
  return parts.join(' ')
}
