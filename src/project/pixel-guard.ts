/** Compare uncompressed RGBA pixels. The predicate receives the red byte offset. */
export function comparePixels(
  original: Uint8Array | Uint8ClampedArray,
  revised: Uint8Array | Uint8ClampedArray,
  protectedAt: (offset: number) => boolean,
) {
  if (original.length !== revised.length || original.length % 4)
    throw Error('Different raster dimensions')
  let protectedChanges = 0,
    changedPixels = 0
  for (let i = 0; i < original.length; i += 4) {
    if (
      original[i] === revised[i] &&
      original[i + 1] === revised[i + 1] &&
      original[i + 2] === revised[i + 2] &&
      original[i + 3] === revised[i + 3]
    )
      continue
    changedPixels++
    if (protectedAt(i)) protectedChanges++
  }
  return { protectedChanges, changedPixels }
}
