// Serialize resolved SVG element descriptors to an SVG string. Pure and dumb on
// purpose: all geometry/coordinate work happens in resolve.ts; this only renders
// the tree to text.

export interface SvgEl {
  tag: string
  attrs: Record<string, string | number>
  children?: SvgEl[]
  /** Text content (for <text>). */
  text?: string
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
}

function escapeText(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderEl(el: SvgEl, indent: string): string {
  const attrs = Object.entries(el.attrs)
    .map(([k, v]) => `${k}="${escapeAttr(String(v))}"`)
    .join(' ')
  const open = attrs ? `${el.tag} ${attrs}` : el.tag

  const hasChildren = el.children != null && el.children.length > 0

  // Text WITH children (e.g. <text>Hi<animate/></text> or <tspan>H<animate/></tspan>, kinetic
  // typography / draw-on). Render INLINE — a newline/indent between the glyph and the child would
  // become collapsible whitespace inside the text run and could shift glyph spacing.
  if (el.text != null && hasChildren) {
    const inner = el.children!.map((c) => renderEl(c, '')).join('')
    return `${indent}<${open}>${escapeText(el.text)}${inner}</${el.tag}>`
  }
  // Text only — unchanged.
  if (el.text != null) {
    return `${indent}<${open}>${escapeText(el.text)}</${el.tag}>`
  }
  // Leaf — unchanged.
  if (!hasChildren) {
    return `${indent}<${open}/>`
  }
  // Children only (groups, restructured kinetic <text> of <tspan>s) — unchanged block layout.
  const inner = el.children!.map((c) => renderEl(c, indent + '  ')).join('\n')
  return `${indent}<${open}>\n${inner}\n${indent}</${el.tag}>`
}

export interface ResolvedDoc {
  size: number
  background?: string
  defs: SvgEl[]
  body: SvgEl[]
  warnings: string[]
}

export function serialize(doc: ResolvedDoc): string {
  const { size } = doc
  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`,
  )
  if (doc.background) {
    parts.push(`  <rect x="0" y="0" width="${size}" height="${size}" fill="${doc.background}"/>`)
  }
  if (doc.defs.length > 0) {
    parts.push('  <defs>')
    parts.push(...doc.defs.map((d) => renderEl(d, '    ')))
    parts.push('  </defs>')
  }
  parts.push(...doc.body.map((b) => renderEl(b, '  ')))
  parts.push('</svg>')
  return parts.join('\n')
}
