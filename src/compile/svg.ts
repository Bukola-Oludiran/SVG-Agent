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
  // Text-content elements (<text>/<tspan>) must render their children INLINE — any newline/indent
  // BETWEEN text-run children becomes collapsible whitespace inside the run and shifts glyph spacing
  // (resvg renders it as space glyphs). This covers <text>Hi<animate/>, <tspan>H<animate/>, AND a
  // kinetic <text> restructured into <tspan>s (el.text cleared, children only).
  const isTextRun = el.tag === 'text' || el.tag === 'tspan'

  // Text WITH children (e.g. <text>Hi<animate/></text>) — inline.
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
  // A text-content element with children only (restructured kinetic <text> of <tspan>s) — inline.
  if (isTextRun) {
    const inner = el.children!.map((c) => renderEl(c, '')).join('')
    return `${indent}<${open}>${inner}</${el.tag}>`
  }
  // Generic children (groups, defs) — block layout, unchanged.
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
