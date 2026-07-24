import type { Document, Paint, Shape } from '../ir/types'
import { xmlToDocument } from '../ir/xml'
import { pixelGrid } from '../components/processFields'
import { rasterize } from '../raster/rasterize'
import { createGovernedRasterAsset } from '../raster/governed-fragment'
import type { BenchPositiveControlSpec } from './positive-controls'

export interface GeneratedBenchPositiveControl {
  spec: BenchPositiveControlSpec
  build: () => Document
}

const xml = (source: string): Document => xmlToDocument(source)

function characterControl(): Document {
  return xml(`<Document size="512" background="#f3eddf">
    <Palette>
      <Color name="ink" hex="#123c2d"/><Color name="body" hex="#68b86b"/>
      <Color name="cream" hex="#fff9eb"/><Color name="accent" hex="#f2a33a"/><Color name="pink" hex="#ef7184"/>
    </Palette>
    <Root>
      <Ellipse id="ground" center="0 -0.7" rx="0.62" ry="0.12" fill="#d9cfbd" opacity="0.65"/>
      <Group id="mascot" fill="body" stroke="ink" strokeWidth="0.035" strokeLinejoin="round">
        <Ellipse id="body" center="0 -0.08" rx="0.56" ry="0.68"/>
        <Symmetry mirror="vertical"><Ellipse center="-0.44 0.47" rx="0.19" ry="0.24" fill="pink"/></Symmetry>
        <Ellipse id="belly" center="0 -0.28" rx="0.36" ry="0.3" fill="cream" stroke="none"/>
        <Symmetry mirror="vertical"><Ellipse center="-0.53 -0.12" rx="0.13" ry="0.29" rotate="-22"/></Symmetry>
        <Symmetry mirror="vertical"><Ellipse center="-0.27 -0.66" rx="0.22" ry="0.12" fill="accent"/></Symmetry>
      </Group>
      <Group id="face" fill="ink">
        <Symmetry mirror="vertical"><Ellipse center="-0.2 0.16" rx="0.12" ry="0.15" fill="cream" stroke="ink" strokeWidth="0.025"/></Symmetry>
        <Symmetry mirror="vertical"><Circle center="-0.19 0.14" r="0.065"/></Symmetry>
        <Symmetry mirror="vertical"><Circle center="-0.17 0.19" r="0.021" fill="#ffffff"/></Symmetry>
        <Path id="smile" fill="none" stroke="ink" strokeWidth="0.035" strokeLinecap="round"><M to="-0.16 -0.03"/><Q c="0 -0.18" to="0.16 -0.03"/></Path>
        <Ellipse center="0 0.03" rx="0.055" ry="0.035" fill="accent"/>
      </Group>
      <Group id="identity-prop" translate="0.47 -0.31" rotate="-10">
        <Path fill="accent" stroke="ink" strokeWidth="0.025"><M to="0 0.26"/><L to="0.075 0.07"/><L to="0.28 0.06"/><L to="0.12 -0.07"/><L to="0.18 -0.28"/><L to="0 -0.16"/><L to="-0.18 -0.28"/><L to="-0.12 -0.07"/><L to="-0.28 0.06"/><L to="-0.075 0.07"/><Z/></Path>
      </Group>
    </Root>
  </Document>`)
}

function printmakingControl(): Document {
  return xml(`<Document size="512" background="#f2ead8">
    <Palette><Color name="blue" hex="#147f9c"/><Color name="red" hex="#ef4b5f"/><Color name="ink" hex="#25313a"/></Palette>
    <Defs>
      <ClipPath id="fruit-clip"><Circle center="0 0" r="0.58"/></ClipPath>
      <PencilTexture id="paper-tooth" roughnessPx="0.7" grain="0.14" grainPx="1.1" stroke="0.05" blotch="0.08" seed="17"/>
    </Defs>
    <Root>
      <Group id="blue-plate" fill="blue" filter="paper-tooth">
        <Circle center="-0.03 0" r="0.59"/>
        <Path><M to="-0.08 0.57"/><C c1="-0.2 0.82" c2="-0.52 0.79" to="-0.59 0.55"/><C c1="-0.4 0.49" c2="-0.19 0.47" to="-0.08 0.57"/><Z/></Path>
      </Group>
      <Group id="red-plate" fill="red" transform="translate(0.025 -0.018)" opacity="0.88" filter="paper-tooth">
        <Path><M to="-0.5 0.27"/><C c1="-0.23 0.48" c2="0.27 0.46" to="0.53 0.17"/><C c1="0.39 -0.18" c2="0.08 -0.47" to="-0.33 -0.42"/><C c1="-0.52 -0.2" c2="-0.58 0.02" to="-0.5 0.27"/><Z/></Path>
        <HalftoneField id="riso-dots" center="0 0" width="1.05" height="0.95" columns="18" rows="16" tone="linear" angleDeg="-35" minTone="0.08" maxTone="0.78" clip="fruit-clip"/>
      </Group>
      <Path id="fruit-contour" fill="none" stroke="ink" strokeWidth="0.028"><M to="-0.51 0.29"/><C c1="-0.26 0.55" c2="0.3 0.53" to="0.56 0.2"/><C c1="0.48 -0.25" c2="0.12 -0.59" to="-0.37 -0.48"/><C c1="-0.62 -0.18" c2="-0.66 0.05" to="-0.51 0.29"/><Z/></Path>
      <OutlineText id="caption" at="0 -0.78" content="TWO INKS / ONE FRUIT" font="mono" fontSize="0.085" tracking="0.018" anchor="middle" fill="ink"/>
    </Root>
  </Document>`)
}

function technicalControl(): Document {
  return xml(`<Document size="512" background="#10375b">
    <Palette><Color name="line" hex="#d7efff"/><Color name="accent" hex="#f6b647"/><Color name="ghost" hex="#6ba6cc"/></Palette>
    <Root>
      <Group id="construction-grid" stroke="ghost" strokeWidth="0.006" opacity="0.35">
        <Symmetry array="9x9" step="0.22 0.22"><Line a="-0.88 -0.88" b="-0.88 0.88"/></Symmetry>
        <Symmetry array="9x9" step="0.22 0.22"><Line a="-0.88 -0.88" b="0.88 -0.88"/></Symmetry>
      </Group>
      <Group id="camera-elevation" fill="none" stroke="line" strokeWidth="0.025">
        <Rect id="body" center="-0.08 0" width="1.12" height="0.68" rx="0.06"/>
        <Rect id="top-housing" center="-0.23 0.46" width="0.43" height="0.23" rx="0.025"/>
        <Circle id="lens-outer" center="0.15 0" r="0.34"/>
        <Circle id="lens-mid" center="0.15 0" r="0.23"/>
        <Circle id="lens-inner" center="0.15 0" r="0.11" stroke="accent"/>
        <Rect id="grip" center="-0.55 -0.08" width="0.18" height="0.45" rx="0.035"/>
        <Line a="-0.79 -0.5" b="0.7 -0.5"/><Line a="-0.79 -0.54" b="-0.79 -0.46"/><Line a="0.7 -0.54" b="0.7 -0.46"/>
        <Line a="0.72 -0.36" b="0.72 0.36"/><Line a="0.68 -0.36" b="0.76 -0.36"/><Line a="0.68 0.36" b="0.76 0.36"/>
      </Group>
      <Group id="leaders" fill="none" stroke="accent" strokeWidth="0.014">
        <Polyline points="0.34 0.19, 0.68 0.62, 0.87 0.62"/><Circle center="0.34 0.19" r="0.018" fill="accent"/>
        <Polyline points="-0.23 0.46, -0.57 0.72, -0.87 0.72"/><Circle center="-0.23 0.46" r="0.018" fill="accent"/>
        <Polyline points="-0.55 -0.08, -0.73 -0.7, -0.9 -0.7"/><Circle center="-0.55 -0.08" r="0.018" fill="accent"/>
      </Group>
      <Group id="labels" fill="line">
        <OutlineText at="0.87 0.68" content="01 OPTICAL GROUP" font="mono" fontSize="0.052" anchor="end"/>
        <OutlineText at="-0.87 0.78" content="02 PRISM HOUSING" font="mono" fontSize="0.052" anchor="start"/>
        <OutlineText at="-0.9 -0.76" content="03 CONTROL GRIP" font="mono" fontSize="0.052" anchor="start"/>
        <OutlineText at="-0.04 -0.62" content="148 MM" font="mono" fontSize="0.05" anchor="middle"/>
        <OutlineText at="0.81 0" content="72 MM" font="mono" fontSize="0.05" anchor="middle" rotate="-90"/>
      </Group>
    </Root>
  </Document>`)
}

function historicalControl(): Document {
  return xml(`<Document size="512" background="#18243a">
    <Palette><Color name="ivory" hex="#f4ead7"/><Color name="gold" hex="#c99a45"/><Color name="shadow" hex="#75613d"/></Palette>
    <Root>
      <Group id="double-frame" fill="none" stroke="gold">
        <Rect center="0 0" width="1.72" height="1.72" strokeWidth="0.026"/>
        <Rect center="0 0" width="1.61" height="1.61" strokeWidth="0.009"/>
        <Symmetry mirror="both"><Path strokeWidth="0.025"><M to="-0.8 0.56"/><L to="-0.68 0.56"/><L to="-0.68 0.68"/><L to="-0.56 0.68"/><L to="-0.56 0.8"/></Path></Symmetry>
      </Group>
      <Group id="urn" fill="ivory" stroke="gold" strokeWidth="0.025">
        <Path><M to="-0.28 0.18"/><C c1="-0.34 -0.04" c2="-0.27 -0.34" to="-0.15 -0.47"/><L to="-0.24 -0.6"/><L to="0.24 -0.6"/><L to="0.15 -0.47"/><C c1="0.27 -0.34" c2="0.34 -0.04" to="0.28 0.18"/><Z/></Path>
        <Rect center="0 0.23" width="0.62" height="0.12" rx="0.025"/>
        <Path fill="none"><M to="-0.29 0.12"/><C c1="-0.65 0.16" c2="-0.61 -0.24" to="-0.31 -0.29"/></Path>
        <Path fill="none"><M to="0.29 0.12"/><C c1="0.65 0.16" c2="0.61 -0.24" to="0.31 -0.29"/></Path>
      </Group>
      <Group id="laurel" fill="gold" stroke="none">
        <Path fill="none" stroke="gold" strokeWidth="0.018"><M to="-0.05 -0.45"/><C c1="-0.58 -0.34" c2="-0.72 0.18" to="-0.62 0.58"/></Path>
        <Symmetry mirror="vertical"><Group>
          <Ellipse center="-0.22 -0.39" rx="0.055" ry="0.13" rotate="-65"/>
          <Ellipse center="-0.38 -0.28" rx="0.055" ry="0.13" rotate="-52"/>
          <Ellipse center="-0.51 -0.12" rx="0.055" ry="0.13" rotate="-38"/>
          <Ellipse center="-0.59 0.08" rx="0.055" ry="0.13" rotate="-20"/>
          <Ellipse center="-0.62 0.31" rx="0.055" ry="0.13" rotate="-5"/>
        </Group></Symmetry>
      </Group>
      <OutlineText at="0 0.58" content="CIVITAS" font="serif" fontSize="0.16" tracking="0.035" anchor="middle" fill="ivory"/>
      <OutlineText at="0 -0.76" content="ORDER • MEASURE • GRACE" font="serif" fontSize="0.058" tracking="0.012" anchor="middle" fill="gold"/>
    </Root>
  </Document>`)
}

function organicControl(): Document {
  return xml(`<Document size="512" background="#efe8d5">
    <Palette><Color name="ink" hex="#24483a"/><Color name="leaf" hex="#5f8f62"/><Color name="flower" hex="#b85c78"/><Color name="gold" hex="#bc8b3d"/></Palette>
    <Root>
      <Group id="art-nouveau-frame" fill="none" stroke="ink" strokeWidth="0.025">
        <Path><M to="-0.72 -0.72"/><C c1="-0.88 -0.18" c2="-0.82 0.62" to="-0.38 0.78"/><C c1="-0.2 0.86" c2="0.2 0.86" to="0.38 0.78"/><C c1="0.82 0.62" c2="0.88 -0.18" to="0.72 -0.72"/></Path>
        <Path stroke="gold" strokeWidth="0.012"><M to="-0.62 -0.67"/><C c1="-0.71 0.06" c2="-0.58 0.56" to="-0.27 0.7"/><C c1="-0.12 0.77" c2="0.12 0.77" to="0.27 0.7"/><C c1="0.58 0.56" c2="0.71 0.06" to="0.62 -0.67"/></Path>
      </Group>
      <Group id="iris" stroke="ink" strokeWidth="0.018">
        <Path id="stem" fill="none" stroke="leaf" strokeWidth="0.055"><M to="0 -0.72"/><C c1="-0.08 -0.29" c2="0.09 0.04" to="0 0.3"/></Path>
        <Symmetry radial="3" around="0 0.34"><Ellipse center="0 0.53" rx="0.16" ry="0.31" fill="flower" rotate="0"/></Symmetry>
        <Symmetry radial="3" around="0 0.31"><Ellipse center="0 0.44" rx="0.095" ry="0.22" fill="#d9899d" rotate="60"/></Symmetry>
        <Circle center="0 0.32" r="0.075" fill="gold"/>
        <Symmetry mirror="vertical"><Path fill="leaf"><M to="-0.02 -0.28"/><C c1="-0.39 -0.16" c2="-0.54 -0.42" to="-0.51 -0.6"/><C c1="-0.25 -0.57" c2="-0.1 -0.45" to="-0.02 -0.28"/><Z/></Path></Symmetry>
      </Group>
      <Group id="whiplash-vines" fill="none" stroke="leaf" strokeWidth="0.022">
        <Symmetry mirror="vertical"><Path><M to="-0.1 -0.62"/><C c1="-0.62 -0.52" c2="-0.74 -0.1" to="-0.52 0.16"/><C c1="-0.34 0.34" c2="-0.24 0.18" to="-0.31 0.04"/></Path></Symmetry>
      </Group>
      <OutlineText at="0 -0.82" content="IRIS" font="serif" fontSize="0.11" tracking="0.05" anchor="middle" fill="ink"/>
    </Root>
  </Document>`)
}

function pixelValues(points: readonly [number, number][], columns = 16, rows = 16): number[] {
  const values = Array<number>(columns * rows).fill(0)
  for (const [x, y] of points) if (x >= 0 && x < columns && y >= 0 && y < rows) values[y * columns + x] = 1
  return values
}

function digitalControl(): Document {
  const body: [number, number][] = []
  const glass: [number, number][] = []
  const flame: [number, number][] = []
  for (let y = 3; y <= 11; y++) for (let x = 5; x <= 10; x++) {
    const halfWidth = y < 6 ? y - 2 : y > 9 ? 12 - y : 3
    if (Math.abs(x - 7.5) <= halfWidth) body.push([x, y])
  }
  for (let y = 5; y <= 7; y++) for (let x = 6; x <= 9; x++) glass.push([x, y])
  flame.push([7, 12], [8, 12], [6, 13], [7, 13], [8, 13], [9, 13], [7, 14], [8, 14])
  const paint = (fill: string): Paint => ({ fill: { kind: 'hex', value: fill }, stroke: { kind: 'none' } })
  const layers: Shape[] = [
    pixelGrid({ id: 'rocket', width: 1.2, height: 1.2, columns: 16, rows: 16, values: pixelValues(body), paint: paint('#e8edf2') }),
    pixelGrid({ id: 'window', width: 1.2, height: 1.2, columns: 16, rows: 16, values: pixelValues(glass), paint: paint('#30d7e8') }),
    pixelGrid({ id: 'flame', width: 1.2, height: 1.2, columns: 16, rows: 16, values: pixelValues(flame), paint: paint('#ff5e3a') }),
  ]
  return {
    size: 512,
    background: { kind: 'hex', value: '#11102b' },
    root: {
      kind: 'group',
      children: [
        { kind: 'rect', center: { x: 0, y: -0.65 }, width: 2, height: 0.7, paint: { fill: { kind: 'hex', value: '#2d185c' } } },
        { kind: 'group', id: 'stars', paint: paint('#f9d65c'), children: [
          { kind: 'rect', center: { x: -0.72, y: 0.62 }, width: 0.045, height: 0.045 },
          { kind: 'rect', center: { x: 0.67, y: 0.49 }, width: 0.06, height: 0.06 },
          { kind: 'rect', center: { x: -0.6, y: -0.05 }, width: 0.04, height: 0.04 },
          { kind: 'rect', center: { x: 0.73, y: -0.18 }, width: 0.04, height: 0.04 },
        ] },
        ...layers,
        { kind: 'outlineText', at: { x: 0, y: -0.84 }, content: 'LAUNCH_84', font: 'mono', fontSize: 0.1, tracking: 0.025, anchor: 'middle', paint: paint('#30d7e8') },
      ],
    },
  }
}

function collageControl(): Document {
  const sourceSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="128" viewBox="0 0 192 128"><rect width="192" height="128" fill="#d9c3a0"/><path d="M0 96L48 42l35 28 38-52 71 78v32H0z" fill="#355b63"/><circle cx="144" cy="31" r="17" fill="#f15c4b"/><path d="M0 103h192v25H0z" fill="#1f2b2f"/></svg>'
  const asset = createGovernedRasterAsset({
    id: 'owned-landscape-cutout',
    dataBase64: Buffer.from(rasterize(sourceSvg, { width: 192 })).toString('base64'),
    description: 'Owned geometric landscape fragment generated for the scrapbook control',
    provenance: { license: 'owned', sourceRef: 'bench-positive-control:collage-landscape-v1', attestedBy: 'Davinci Bench' },
  })
  return xmlToDocument(`<Document size="512" background="#e7dcc5">
    <Palette><Color name="ink" hex="#202428"/><Color name="red" hex="#ef594b"/><Color name="blue" hex="#2b6777"/><Color name="paper" hex="#f8f0dc"/></Palette>
    <Defs>
      <Mask id="torn-photo"><TornPaper center="-0.12 0.08" width="1.35" height="0.9" teethPerEdge="18" roughness="0.035" seed="29" fill="#ffffff"/></Mask>
    </Defs>
    <Root>
      <Rect id="blue-paper" center="0.3 -0.05" width="1.25" height="1.35" rotate="-8" fill="blue"/>
      <Rect id="red-paper" center="-0.42 -0.18" width="0.72" height="1.25" rotate="7" fill="red"/>
      <RasterFragment id="landscape" assetId="owned-landscape-cutout" center="-0.12 0.08" width="1.35" height="0.9" crop="0.08 0.05 0.82 0.86" alt="Geometric mountain landscape cutout" mask="torn-photo"/>
      <Group id="tape" opacity="0.72">
        <Rect center="-0.42 0.55" width="0.42" height="0.13" rotate="-13" fill="#f3d98b"/>
        <Rect center="0.43 -0.41" width="0.38" height="0.13" rotate="-13" fill="#f3d98b"/>
      </Group>
      <OutlineText id="headline" at="-0.72 0.77" content="GO\nOUTSIDE" font="display" fontSize="0.23" leading="0.21" anchor="start" fill="ink"/>
      <OutlineText at="0.73 -0.78" content="FIELD NOTE 07" font="mono" fontSize="0.065" tracking="0.012" anchor="end" fill="paper"/>
      <Path fill="none" stroke="ink" strokeWidth="0.025"><M to="-0.86 -0.69"/><C c1="-0.54 -0.53" c2="-0.3 -0.82" to="0.02 -0.67"/></Path>
    </Root>
  </Document>`, { rasterAssets: [asset] })
}

function generated(
  id: string,
  familyId: string,
  registerId: string,
  build: () => Document,
  expectedSvgSha256?: string,
): GeneratedBenchPositiveControl {
  return {
    spec: {
      id,
      familyId,
      registerId,
      generatorId: id,
      ...(expectedSvgSha256 ? { expectedSvgSha256 } : {}),
      minimumPaths: 1,
      cropSafeRegion: [0.28, 0.28, 0.44, 0.44],
    },
    build,
  }
}

export const BENCH_GENERATED_POSITIVE_CONTROLS: readonly GeneratedBenchPositiveControl[] = Object.freeze([
  generated('character-cartoon-kawaii-mascot', 'character-cartoon', 'kawaii-mascot', characterControl, '548b1a9d979bc8fc017a86d3d9523eb5a50fc019aa5a5cdaaf018f9516333563'),
  generated('printmaking-ink-risograph', 'printmaking-ink', 'risograph', printmakingControl, '20dc5d5f1612c2547ee3c1d9564ebc5822664773290ae68faaaec1b06727605d'),
  generated('technical-information-blueprint', 'technical-information', 'blueprint', technicalControl, 'ecee29741ebfa16aedc0f41e3a29631fc4a213a0932113de2f6f064e09796b3c'),
  generated('historical-ornament-neoclassical', 'historical-ornament', 'neoclassical-restraint', historicalControl, '61eb30ee66a72364380f6293479a53dad226cde873cc58fd55bc3b6790bd6031'),
  generated('organic-decorative-art-nouveau', 'organic-decorative', 'art-nouveau', organicControl, '440e2cd88a3da956055dba207f1c4992e33c2f44f70d81555dd7d59abd24b33c'),
  generated('digital-nostalgia-pixel-art', 'digital-nostalgia', 'pixel-art', digitalControl, '000333f5d0cfcaae1592db9fb8d84453997115a0465ed007509dcf71b54dd791'),
  generated('collage-counterculture-scrapbook', 'collage-counterculture', 'scrapbook', collageControl, '8edbcfcad2595d34ef455f1c561326358eda119c6019517d03ece98471773aca'),
])
