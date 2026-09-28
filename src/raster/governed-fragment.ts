import { sha256 as hashBytes } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import type { Document, GovernedRasterAsset, RasterAssetProvenance, Shape } from '../ir/types'

export const GOVERNED_RASTER_ASSET_SCHEMA_VERSION = 1 as const
export const MAX_GOVERNED_RASTER_BYTES = 1_048_576
export const MAX_GOVERNED_RASTER_DIMENSION = 4096
export const MAX_GOVERNED_RASTER_PIXELS = 16_777_216

export interface CreateGovernedRasterAssetInput {
  id: string
  dataBase64: string
  description: string
  provenance: RasterAssetProvenance
}

function normalizedBase64(value: string): string {
  const normalized = value.replace(/\s+/g, '')
  if (normalized.length === 0 || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error('raster asset dataBase64 is not canonical base64')
  }
  return normalized
}

function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (bytes.byteLength < 33 || signature.some((value, index) => bytes[index] !== value)) {
    throw new Error('governed raster assets must be valid PNG data')
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') throw new Error('PNG is missing its leading IHDR chunk')
  let offset = 8
  let chunkIndex = 0
  let sawEnd = false
  while (offset + 12 <= bytes.byteLength) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8))
    const next = offset + 12 + length
    if (next > bytes.byteLength) throw new Error(`PNG ${type || '<unknown>'} chunk is truncated`)
    if (chunkIndex === 0 && (type !== 'IHDR' || length !== 13)) throw new Error('PNG must begin with a 13-byte IHDR chunk')
    if (type === 'IEND') {
      if (length !== 0 || next !== bytes.byteLength) throw new Error('PNG IEND chunk must be empty and final')
      sawEnd = true
      break
    }
    offset = next
    chunkIndex++
  }
  if (!sawEnd) throw new Error('PNG is missing its final IEND chunk')
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  if (width < 1 || height < 1 || width > MAX_GOVERNED_RASTER_DIMENSION || height > MAX_GOVERNED_RASTER_DIMENSION) {
    throw new Error(`PNG dimensions must be from 1 to ${MAX_GOVERNED_RASTER_DIMENSION}`)
  }
  if (width * height > MAX_GOVERNED_RASTER_PIXELS) throw new Error(`PNG exceeds the ${MAX_GOVERNED_RASTER_PIXELS}-pixel budget`)
  return { width, height }
}

function sha256(bytes: Uint8Array): string {
  return bytesToHex(hashBytes(bytes))
}

function validateMetadata(asset: GovernedRasterAsset): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(asset.id)) throw new Error(`invalid governed raster asset id "${asset.id}"`)
  if (asset.mediaType !== 'image/png') throw new Error(`raster asset "${asset.id}" must use image/png`)
  if (!asset.description.trim()) throw new Error(`raster asset "${asset.id}" requires a description`)
  if (!asset.provenance.sourceRef.trim() || !asset.provenance.attestedBy.trim()) {
    throw new Error(`raster asset "${asset.id}" requires sourceRef and attestedBy provenance`)
  }
  if (asset.provenance.license === 'licensed' && !asset.provenance.licenseId?.trim()) {
    throw new Error(`licensed raster asset "${asset.id}" requires licenseId`)
  }
}

export function createGovernedRasterAsset(input: CreateGovernedRasterAssetInput): GovernedRasterAsset {
  const dataBase64 = normalizedBase64(input.dataBase64)
  const bytes = Uint8Array.from(atob(dataBase64), c => c.charCodeAt(0))
  if (bytes.byteLength > MAX_GOVERNED_RASTER_BYTES) throw new Error(`raster asset exceeds the ${MAX_GOVERNED_RASTER_BYTES}-byte budget`)
  const dimensions = pngDimensions(bytes)
  const asset: GovernedRasterAsset = {
    id: input.id,
    mediaType: 'image/png',
    dataBase64,
    width: dimensions.width,
    height: dimensions.height,
    sha256: sha256(bytes),
    description: input.description,
    provenance: { ...input.provenance },
  }
  validateMetadata(asset)
  return Object.freeze({ ...asset, provenance: Object.freeze(asset.provenance) })
}

export function validateGovernedRasterAsset(asset: GovernedRasterAsset): GovernedRasterAsset {
  validateMetadata(asset)
  const rebuilt = createGovernedRasterAsset({
    id: asset.id,
    dataBase64: asset.dataBase64,
    description: asset.description,
    provenance: asset.provenance,
  })
  if (asset.width !== rebuilt.width || asset.height !== rebuilt.height) throw new Error(`raster asset "${asset.id}" dimension metadata does not match its PNG`)
  if (asset.sha256 !== rebuilt.sha256) throw new Error(`raster asset "${asset.id}" sha256 does not match its PNG`)
  return rebuilt
}

export function indexGovernedRasterAssets(assets: readonly GovernedRasterAsset[] = []): ReadonlyMap<string, GovernedRasterAsset> {
  const map = new Map<string, GovernedRasterAsset>()
  for (const source of assets) {
    const asset = validateGovernedRasterAsset(source)
    if (map.has(asset.id)) throw new Error(`duplicate governed raster asset id "${asset.id}"`)
    map.set(asset.id, asset)
  }
  return map
}

function walkRasterRefs(shape: Shape, visit: (assetId: string) => void): void {
  if (shape.kind === 'rasterFragment') visit(shape.assetId)
  if (shape.kind === 'group' || shape.kind === 'boolean' || shape.kind === 'lens') shape.children.forEach((child) => walkRasterRefs(child, visit))
  if (shape.kind === 'symmetry' || shape.kind === 'offset' || shape.kind === 'extrude') walkRasterRefs(shape.child, visit)
}

export function validateGovernedRasterDocument(doc: Document): ReadonlyMap<string, GovernedRasterAsset> {
  const assets = indexGovernedRasterAssets(doc.rasterAssets)
  walkRasterRefs(doc.root, (assetId) => {
    if (!assets.has(assetId)) throw new Error(`raster fragment references unknown governed asset "${assetId}"`)
  })
  for (const def of doc.defs ?? []) {
    if (def.kind === 'clipPath' || def.kind === 'mask') walkRasterRefs(def.shape, () => {
      throw new Error('raster fragments are not allowed inside clip paths or masks')
    })
  }
  return assets
}

export function governedRasterDataUri(asset: GovernedRasterAsset): string {
  return `data:${asset.mediaType};base64,${asset.dataBase64}`
}
