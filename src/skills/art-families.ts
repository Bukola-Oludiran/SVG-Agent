export const BENCH_ART_STYLE_SCHEMA_VERSION = 1 as const
export const BENCH_ART_REGISTER_VERSION = '1.0.0' as const

export const BENCH_ART_FAMILY_IDS = [
  'character-cartoon',
  'printmaking-ink',
  'technical-information',
  'mechanical-retrofuture',
  'historical-ornament',
  'organic-decorative',
  'digital-nostalgia',
  'collage-counterculture',
] as const

export type BenchArtFamilyId = (typeof BENCH_ART_FAMILY_IDS)[number]

export const BENCH_ASSET_ROLES = [
  'hero-object',
  'editorial-illustration',
  'character',
  'diagram',
  'icon-system',
  'background-field',
  'pattern',
  'collection',
] as const

export type BenchAssetRole = (typeof BENCH_ASSET_ROLES)[number]

export interface BenchArtStyleAxes {
  representation: 'symbolic' | 'stylized' | 'representational'
  depth: 'flat' | 'layered' | 'volumetric'
  materiality: 'clean' | 'tactile' | 'skeuomorphic'
  detail: 'icon' | 'editorial' | 'hero'
  lighting: 'flat' | 'studio' | 'dramatic'
  texture: 'clean' | 'grain' | 'halftone' | 'stipple' | 'pixel' | 'collage'
}

type AxisAllowlist = { readonly [K in keyof BenchArtStyleAxes]: readonly BenchArtStyleAxes[K][] }

export interface BenchArtRegister {
  id: string
  version: typeof BENCH_ART_REGISTER_VERSION
  familyId: BenchArtFamilyId
  label: string
  description: string
  promptSignals: readonly string[]
  compatibleRoles: readonly BenchAssetRole[]
  defaults: Readonly<BenchArtStyleAxes>
  signature: string
  construction: readonly string[]
  techniques: readonly string[]
  constraints: readonly string[]
  critic: readonly string[]
}

export interface BenchArtFamily {
  id: BenchArtFamilyId
  version: typeof BENCH_ART_REGISTER_VERSION
  label: string
  description: string
  grammar: readonly string[]
  constraints: readonly string[]
  axisAllowlist: AxisAllowlist
  registers: readonly BenchArtRegister[]
}

export interface BenchArtStyleIntent {
  familyId?: BenchArtFamilyId
  registerId?: string
  axes?: Partial<BenchArtStyleAxes>
}

export interface BenchArtStyleSelectionInput {
  prompt: string
  role: BenchAssetRole
  intent?: BenchArtStyleIntent
}

export interface BenchArtStyleCandidate {
  familyId: BenchArtFamilyId
  registerId: string
  score: number
  evidence: readonly string[]
}

export interface BenchArtStyleCommitment {
  schemaVersion: typeof BENCH_ART_STYLE_SCHEMA_VERSION
  familyId: BenchArtFamilyId
  registerId: string
  registerVersion: typeof BENCH_ART_REGISTER_VERSION
  selectionSource: 'auto' | 'family' | 'register'
  axes: Readonly<BenchArtStyleAxes>
  shortlist: readonly BenchArtStyleCandidate[]
}

const REPRESENTATION = ['symbolic', 'stylized', 'representational'] as const
const DEPTH = ['flat', 'layered', 'volumetric'] as const
const MATERIALITY = ['clean', 'tactile', 'skeuomorphic'] as const
const DETAIL = ['icon', 'editorial', 'hero'] as const
const LIGHTING = ['flat', 'studio', 'dramatic'] as const
const TEXTURE = ['clean', 'grain', 'halftone', 'stipple', 'pixel', 'collage'] as const

function register(
  familyId: BenchArtFamilyId,
  value: Omit<BenchArtRegister, 'familyId' | 'version'>,
): BenchArtRegister {
  return Object.freeze({ ...value, familyId, version: BENCH_ART_REGISTER_VERSION })
}

const characterCartoon: BenchArtFamily = {
  id: 'character-cartoon', version: BENCH_ART_REGISTER_VERSION, label: 'Character Cartoon',
  description: 'Character-led illustration built from readable silhouettes, pose grammar, facial economy, and controlled exaggeration.',
  grammar: [
    'Establish the pose and silhouette before costume, texture, or facial detail.',
    'Make expression legible through a small number of deliberate landmarks.',
    'Keep the character and its supporting props separable as named editable groups.',
  ],
  constraints: ['Do not substitute a generic mascot for subject-specific anatomy.', 'Do not let decorative energy destroy the action line.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized'], depth: ['flat', 'layered'], materiality: ['clean', 'tactile'],
    detail: ['icon', 'editorial', 'hero'], lighting: ['flat', 'studio', 'dramatic'], texture: ['clean', 'grain', 'halftone'],
  },
  registers: [
    register('character-cartoon', {
      id: 'rubber-hose', label: 'Rubber-hose', description: '1920s–30s animation elasticity with pie-cut eyes, noodle limbs, and rhythmic poses.',
      promptSignals: ['rubber hose', 'vintage cartoon', 'noodle limbs', 'pie-cut eyes', '1920s animation'],
      compatibleRoles: ['character', 'hero-object', 'editorial-illustration'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'flat', texture: 'grain' },
      signature: 'One elastic action line connects gloved hands, hose-like limbs, pie-cut eyes, and a staged vaudeville pose.',
      construction: ['Draw one continuous action line through the torso and limbs.', 'Build head, gloves, shoes, and facial landmarks as oversized readable masses.', 'Add restrained film-era grain and two-plane cel shading only after the pose reads.'],
      techniques: ['hose curves', 'pie-cut eyes', 'white gloves', 'ink wobble'],
      constraints: ['Avoid modern anime anatomy.', 'Do not use grain to hide a weak silhouette.'],
      critic: ['Does the pose read in solid black?', 'Do limbs feel elastic rather than boneless?'],
    }),
    register('character-cartoon', {
      id: 'kawaii-mascot', label: 'Kawaii mascot', description: 'Compact, rounded character design with high facial clarity and carefully rationed cuteness.',
      promptSignals: ['kawaii', 'cute mascot', 'chibi', 'rounded character', 'adorable'],
      compatibleRoles: ['character', 'icon-system', 'hero-object'],
      defaults: { representation: 'symbolic', depth: 'layered', materiality: 'clean', detail: 'icon', lighting: 'studio', texture: 'clean' },
      signature: 'A compact bean-like silhouette, low facial feature count, and one identifying prop remain legible at icon size.',
      construction: ['Start from one rounded primary body mass.', 'Place eyes and mouth on a strict facial grid with generous negative space.', 'Use one prop or costume cue to encode identity without accessory clutter.'],
      techniques: ['rounded silhouettes', 'facial grid', 'soft highlights', 'identity prop'],
      constraints: ['Do not equate kawaii with an indiscriminate pastel palette.', 'Avoid more than one dominant accessory.'],
      critic: ['Is the identity clear without its color?', 'Does the expression survive at 32px?'],
    }),
    register('character-cartoon', {
      id: 'kidcore-toy', label: 'Kidcore toy', description: 'Loud 1990s toy-box geometry, sticker energy, and deliberately chunky modular characters.',
      promptSignals: ['kidcore', 'toy', '90s kids', 'sticker', 'playroom'],
      compatibleRoles: ['character', 'hero-object', 'collection'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'A chunky toy character is assembled from snap-fit primary forms and surrounded by a bounded sticker constellation.',
      construction: ['Assemble the character from three to five chunky toy-like volumes.', 'Use hard-edged sticker satellites to frame rather than cover the focal form.', 'Reserve the loudest contrast for the face or action.'],
      techniques: ['snap-fit forms', 'sticker keylines', 'chunky contours', 'toy-plastic highlights'],
      constraints: ['Do not scatter motifs uniformly.', 'Do not use childish copy as a substitute for toy construction.'],
      critic: ['Does it feel manufactured as a toy?', 'Is there one focal character amid the noise?'],
    }),
    register('character-cartoon', {
      id: 'lowbrow-grotesque', label: 'Lowbrow grotesque', description: 'Underground-comic exaggeration, uneasy charm, and narrative distortion with disciplined contour hierarchy.',
      promptSignals: ['lowbrow', 'pop surrealism', 'underground comic', 'grotesque', 'tattoo flash'],
      compatibleRoles: ['character', 'editorial-illustration', 'hero-object'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'dramatic', texture: 'grain' },
      signature: 'One exaggerated anatomical feature drives an uneasy narrative while heavy outer contour contains finer internal ink.',
      construction: ['Choose one semantic feature to exaggerate and keep the remaining anatomy subordinate.', 'Build a heavy outside contour before internal hatching and props.', 'Stage one surreal interaction that explains the distortion.'],
      techniques: ['contour hierarchy', 'selective grotesque anatomy', 'tattoo-flash framing', 'dirty ink grain'],
      constraints: ['Do not turn every feature into random grotesquerie.', 'Avoid shock imagery without narrative purpose.'],
      critic: ['Is the distortion specific to the subject?', 'Does the silhouette remain immediately readable?'],
    }),
  ],
}

const printmakingInk: BenchArtFamily = {
  id: 'printmaking-ink', version: BENCH_ART_REGISTER_VERSION, label: 'Printmaking & Ink',
  description: 'Graphic illustration whose form is constructed through ink behavior, plate separation, line, and mark density.',
  grammar: ['Separate paper, ink plates, and overprint relationships explicitly.', 'Let mark density describe hierarchy and volume.', 'Preserve a small, intentional ink vocabulary.'],
  constraints: ['Do not simulate print through a generic noise overlay.', 'Every texture field must describe form, emphasis, or process.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized', 'representational'], depth: ['flat', 'layered'], materiality: ['clean', 'tactile'],
    detail: ['icon', 'editorial', 'hero'], lighting: ['flat', 'dramatic'], texture: ['clean', 'grain', 'halftone', 'stipple'],
  },
  registers: [
    register('printmaking-ink', {
      id: 'risograph', label: 'Risograph', description: 'Layered spot inks, visible paper, controlled misregistration, and economical flat shapes.',
      promptSignals: ['risograph', 'riso', 'spot ink', 'zine', 'misregistration'], compatibleRoles: ['editorial-illustration', 'background-field', 'pattern'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'flat', texture: 'grain' },
      signature: 'Two or three named ink plates overlap into a third color while one deliberate registration shift exposes the printing process.',
      construction: ['Reduce the subject into independent spot-color plates.', 'Design overprint regions rather than adding blended gradients.', 'Offset one secondary plate slightly and keep key landmarks registered.'],
      techniques: ['spot-color plates', 'overprint color', 'paper tooth', 'controlled misregistration'],
      constraints: ['Use at most three active inks.', 'Never misregister facial or semantic landmarks beyond recognition.'],
      critic: ['Could each ink plate be printed separately?', 'Does misregistration feel intentional?'],
    }),
    register('printmaking-ink', {
      id: 'pop-halftone', label: 'Pop halftone', description: 'Comic-scale silhouettes, flat primaries, impact devices, and form-following halftone fields.',
      promptSignals: ['pop art', 'comic', 'halftone', 'screenprint', 'impact burst'], compatibleRoles: ['editorial-illustration', 'hero-object', 'background-field'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'clean', detail: 'editorial', lighting: 'dramatic', texture: 'halftone' },
      signature: 'A dominant cropped silhouette is separated into contour, flat ink, halftone shadow, and one impact field.',
      construction: ['Lock the dominant silhouette and crop before surface treatment.', 'Separate flat local color from a single halftone shadow plane.', 'Add one burst, panel, or caption device to reinforce the action.'],
      techniques: ['heavy contour', 'halftone shadow', 'registration offset', 'impact burst'],
      constraints: ['Do not cover every region in dots.', 'Do not rely on bright primaries without a dominant action.'],
      critic: ['Do halftones describe volume or emphasis?', 'Does the composition read at thumbnail size?'],
    }),
    register('printmaking-ink', {
      id: 'monoline', label: 'Monoline', description: 'One disciplined line weight constructs a scalable subject through contour economy and closure.',
      promptSignals: ['monoline', 'single line', 'outline', 'minimal icon', 'continuous line'], compatibleRoles: ['icon-system', 'diagram', 'editorial-illustration'],
      defaults: { representation: 'symbolic', depth: 'flat', materiality: 'clean', detail: 'icon', lighting: 'flat', texture: 'clean' },
      signature: 'A nearly continuous equal-weight contour resolves the subject with minimal crossings and carefully shaped negative space.',
      construction: ['Identify the minimum landmarks required for recognition.', 'Connect landmarks with one consistent optical stroke weight.', 'Resolve crossings and endpoints so negative shapes remain clean.'],
      techniques: ['equal-weight contour', 'continuous path', 'round joins', 'negative-space closure'],
      constraints: ['Do not introduce shading to compensate for weak contour.', 'Avoid ornamental loops unrelated to the subject.'],
      critic: ['Is every segment necessary?', 'Does the drawing remain legible at icon scale?'],
    }),
    register('printmaking-ink', {
      id: 'pointillist-stipple', label: 'Pointillist/stipple', description: 'Dot density, scale, and directional accumulation model volume without conventional fills.',
      promptSignals: ['pointillism', 'stipple', 'dots', 'engraving dots', 'micron'], compatibleRoles: ['editorial-illustration', 'hero-object', 'pattern'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'dramatic', texture: 'stipple' },
      signature: 'A restrained contour contains density-mapped stipple that opens toward light and condenses around focal form.',
      construction: ['Define a single light direction and tonal value map.', 'Translate value into bounded dot density and limited dot sizes.', 'Preserve clean paper around highlights and focal edges.'],
      techniques: ['density fields', 'seeded dot placement', 'edge stipple', 'paper reserve'],
      constraints: ['Never distribute dots uniformly.', 'Cap dot count and preserve a recognizable silhouette.'],
      critic: ['Does density describe three-dimensional form?', 'Are highlights genuinely paper rather than white paint?'],
    }),
  ],
}

const technicalInformation: BenchArtFamily = {
  id: 'technical-information', version: BENCH_ART_REGISTER_VERSION, label: 'Technical Information',
  description: 'Explanatory illustration organized through measured geometry, semantic labels, projections, and evidence overlays.',
  grammar: ['Prioritize explanatory structure over atmosphere.', 'Use a declared projection and measurement system consistently.', 'Keep labels, callouts, and leaders semantically attached to named parts.'],
  constraints: ['Do not decorate a vague drawing with arbitrary numbers.', 'Every callout must resolve to a real feature.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized', 'representational'], depth: ['flat', 'layered', 'volumetric'], materiality: ['clean'],
    detail: ['icon', 'editorial', 'hero'], lighting: ['flat', 'studio', 'dramatic'], texture: ['clean', 'grain', 'pixel'],
  },
  registers: [
    register('technical-information', {
      id: 'blueprint', label: 'Blueprint', description: 'Orthographic schematic drawing with measured lines, sections, callouts, and construction hierarchy.',
      promptSignals: ['blueprint', 'schematic', 'architectural drawing', 'measurement', 'cutaway'], compatibleRoles: ['diagram', 'editorial-illustration', 'background-field'],
      defaults: { representation: 'representational', depth: 'flat', materiality: 'clean', detail: 'hero', lighting: 'flat', texture: 'clean' },
      signature: 'One measured orthographic subject is crossed by section logic and surrounded by aligned dimensions and numbered leaders.',
      construction: ['Choose plan, elevation, section, or exploded projection explicitly.', 'Draw primary outlines, hidden lines, and construction lines with separate weights.', 'Attach dimensions and callouts to stable named anchors.'],
      techniques: ['orthographic projection', 'dimension lines', 'section hatch', 'numbered leaders'],
      constraints: ['Do not mix perspective with orthographic measurements.', 'Prevent labels from colliding with the measured object.'],
      critic: ['Could a reader reconstruct the object?', 'Are line weights semantically consistent?'],
    }),
    register('technical-information', {
      id: 'isometric', label: 'Isometric', description: 'Fixed-angle axonometric construction for spatial systems, products, maps, and explanatory scenes.',
      promptSignals: ['isometric', 'axonometric', '3d diagram', 'explainer', 'system map'], compatibleRoles: ['diagram', 'hero-object', 'editorial-illustration'],
      defaults: { representation: 'stylized', depth: 'volumetric', materiality: 'clean', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'All major edges follow one axonometric basis while exploded spacing reveals the system without perspective convergence.',
      construction: ['Declare the two screen-space basis directions once.', 'Build primary volumes before routing connectors and labels.', 'Explode or cut away only the layers needed to explain operation.'],
      techniques: ['fixed-angle extrusion', 'exploded layers', 'axonometric routing', 'cutaway faces'],
      constraints: ['Never introduce vanishing-point perspective.', 'Keep connectors on the same projection grid.'],
      critic: ['Do all volumes share one projection?', 'Does depth explain rather than decorate?'],
    }),
    register('technical-information', {
      id: 'pictogram', label: 'Pictogram', description: 'Immediate symbolic communication through a normalized family of reductive silhouettes.',
      promptSignals: ['pictogram', 'wayfinding', 'symbol', 'signage', 'universal icon'], compatibleRoles: ['icon-system', 'diagram'],
      defaults: { representation: 'symbolic', depth: 'flat', materiality: 'clean', detail: 'icon', lighting: 'flat', texture: 'clean' },
      signature: 'A subject is reduced to a standardized silhouette that shares grid, stroke, corner, and optical-weight rules with its family.',
      construction: ['Identify the action or noun that must be understood instantly.', 'Fit its silhouette to a shared keyline grid and optical mass.', 'Test filled and reversed variants at small size.'],
      techniques: ['keyline grid', 'optical normalization', 'silhouette reduction', 'negative cutout'],
      constraints: ['Do not encode meaning through color alone.', 'Avoid culture-specific detail unless the context requires it.'],
      critic: ['Is the meaning recognizable without a label?', 'Does it belong to the same icon family?'],
    }),
    register('technical-information', {
      id: 'surveillance-imaging', label: 'Surveillance imaging', description: 'Captured-evidence framing with timestamps, target boxes, telemetry, and deliberately degraded optical information.',
      promptSignals: ['surveillance', 'cctv', 'thermal', 'biometric', 'targeting', 'timestamp'], compatibleRoles: ['diagram', 'editorial-illustration', 'background-field'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'clean', detail: 'editorial', lighting: 'dramatic', texture: 'pixel' },
      signature: 'One imperfect captured scene is overlaid by a sparse evidence layer whose boxes, timestamp, and telemetry correspond to visible targets.',
      construction: ['Build the underlying camera view before any overlay.', 'Degrade resolution or tonal range consistently with the declared sensor.', 'Attach a small set of targeting and telemetry marks to real scene features.'],
      techniques: ['sensor frame', 'target box', 'timestamp rail', 'scanline or thermal quantization'],
      constraints: ['Do not fill the frame with meaningless HUD marks.', 'Do not depict surveillance as neutral when the brief requires human consequences.'],
      critic: ['Does every overlay correspond to evidence?', 'Is the sensor language internally consistent?'],
    }),
  ],
}

const mechanicalRetrofuture: BenchArtFamily = {
  id: 'mechanical-retrofuture', version: BENCH_ART_REGISTER_VERSION, label: 'Mechanical Retrofuture',
  description: 'Tangible speculative machinery built from coherent period materials, mechanisms, controls, and lighting.',
  grammar: ['Construct one believable mechanism before surface ornament.', 'Derive light, bevel, reflection, and shadow from one global light.', 'Name and layer substrate, body, mechanism, controls, glass, and markings back to front.'],
  constraints: ['Do not scatter decorative gears that perform no visible function.', 'Material choice must follow the declared technological world.'],
  axisAllowlist: {
    representation: ['stylized', 'representational'], depth: ['layered', 'volumetric'], materiality: ['tactile', 'skeuomorphic'],
    detail: ['editorial', 'hero'], lighting: ['studio', 'dramatic'], texture: ['clean', 'grain'],
  },
  registers: [
    register('mechanical-retrofuture', {
      id: 'steampunk', label: 'Steampunk', description: 'Victorian brass, glass, leather, steam routing, and ornamental but legible mechanisms.',
      promptSignals: ['steampunk', 'brass', 'steam', 'victorian machine', 'gauge', 'gear'], compatibleRoles: ['hero-object', 'editorial-illustration'],
      defaults: { representation: 'representational', depth: 'volumetric', materiality: 'skeuomorphic', detail: 'hero', lighting: 'studio', texture: 'grain' },
      signature: 'A brass-and-glass instrument exposes one plausible steam or clockwork path and frames it with restrained Victorian craft.',
      construction: ['Define the device function and energy path.', 'Build its case, mechanism, controls, glass, and labels as separate depth layers.', 'Use brass, iron, leather, and paper according to wear and function.'],
      techniques: ['brushed brass', 'glass meniscus', 'pressure gauge', 'leather or paper label'],
      constraints: ['Every visible gear must connect to a mechanism.', 'Keep ornament subordinate to controls and readouts.'],
      critic: ['Could the device plausibly operate?', 'Is the material response consistent with one light?'],
    }),
    register('mechanical-retrofuture', {
      id: 'dieselpunk', label: 'Dieselpunk', description: 'Interwar industrial mass, riveted steel, oil, soot, and militarized streamline machinery.',
      promptSignals: ['dieselpunk', 'interwar', 'diesel', 'riveted', 'industrial machine', 'soot'], compatibleRoles: ['hero-object', 'editorial-illustration'],
      defaults: { representation: 'representational', depth: 'volumetric', materiality: 'skeuomorphic', detail: 'hero', lighting: 'dramatic', texture: 'grain' },
      signature: 'A heavy riveted body, service panels, exhaust or fuel routing, and one severe instrument cluster communicate industrial force.',
      construction: ['Block the machine as two or three heavy structural masses.', 'Expose service seams, fasteners, vents, and one power route.', 'Apply grime only around mechanically plausible wear zones.'],
      techniques: ['riveted plate', 'oil-dark steel', 'service stencil', 'hard work light'],
      constraints: ['Do not recolor steampunk and call it dieselpunk.', 'Avoid ornamental Victorian scrollwork.'],
      critic: ['Does the machine feel heavy and serviceable?', 'Is wear located where operation would cause it?'],
    }),
    register('mechanical-retrofuture', {
      id: 'rocketpunk-atomic', label: 'Rocketpunk/atomic', description: 'Optimistic 1950s space-age devices with aerodynamic shells, atomic motifs, and consumer-product clarity.',
      promptSignals: ['rocketpunk', 'atomic age', 'space age', 'ray gun', '1950s future', 'rocket'], compatibleRoles: ['hero-object', 'character', 'editorial-illustration'],
      defaults: { representation: 'stylized', depth: 'volumetric', materiality: 'skeuomorphic', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'A smooth enamel shell, chrome control ring, optimistic indicator language, and one atomic or orbital mechanism form a friendly future object.',
      construction: ['Start from an aerodynamic consumer-product silhouette.', 'Inset chrome controls and one orbital or atomic functional motif.', 'Use clean enamel, bakelite, and glass with restrained wear.'],
      techniques: ['enamel shell', 'chrome trim', 'orbital dial', 'starburst indicator'],
      constraints: ['Do not default to neon cyberpunk.', 'Keep the tone optimistic rather than militarized.'],
      critic: ['Does it resemble a plausible 1950s imagined product?', 'Is the atomic motif functional?'],
    }),
    register('mechanical-retrofuture', {
      id: 'cybernetic-apparatus', label: 'Cybernetic apparatus', description: 'Physical-digital instruments combining dark housings, luminous displays, ports, sensors, and readable signal flow.',
      promptSignals: ['cybernetic', 'apparatus', 'cyberpunk device', 'sensor', 'neural interface', 'console'], compatibleRoles: ['hero-object', 'diagram', 'editorial-illustration'],
      defaults: { representation: 'representational', depth: 'volumetric', materiality: 'skeuomorphic', detail: 'hero', lighting: 'dramatic', texture: 'clean' },
      signature: 'A dark tactile chassis surrounds one luminous signal path with legible ports, sensors, controls, and maintenance seams.',
      construction: ['Define signal input, transformation, and output.', 'Build the chassis and physical controls before emissive display layers.', 'Route light and cable cues along the actual signal path.'],
      techniques: ['dark polymer chassis', 'emissive screen', 'port matrix', 'signal routing'],
      constraints: ['Do not use arbitrary cyan-magenta glow.', 'Every cable and display must serve the apparatus function.'],
      critic: ['Can the signal path be followed?', 'Does the glow illuminate nearby material consistently?'],
    }),
  ],
}

const historicalOrnament: BenchArtFamily = {
  id: 'historical-ornament', version: BENCH_ART_REGISTER_VERSION, label: 'Historical Ornament',
  description: 'Period-aware decorative illustration governed by symmetry, frame anatomy, motif hierarchy, and material craft.',
  grammar: ['Establish the frame and symmetry system before ornament.', 'Use historically coherent motif families and materials.', 'Keep a clear hierarchy between cartouche, border, field, and focal subject.'],
  constraints: ['Do not mix motifs from unrelated periods without an explicit hybrid brief.', 'Ornament must reinforce structure rather than fill every gap.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized', 'representational'], depth: ['flat', 'layered', 'volumetric'], materiality: ['clean', 'tactile', 'skeuomorphic'],
    detail: ['editorial', 'hero'], lighting: ['flat', 'studio', 'dramatic'], texture: ['clean', 'grain', 'stipple'],
  },
  registers: [
    register('historical-ornament', {
      id: 'neoclassical-restraint', label: 'Neoclassical restraint', description: 'Measured Greco-Roman proportion, quiet relief, laurel, column, and disciplined ceremonial spacing.',
      promptSignals: ['neoclassical', 'greco-roman', 'classical', 'laurel', 'pediment'], compatibleRoles: ['hero-object', 'editorial-illustration', 'pattern'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'A calm axial frame uses one classical order, a shallow relief focal form, and generous unornamented field.',
      construction: ['Choose one classical order or motif family.', 'Build an axial frame with measured ratios and shallow relief.', 'Reserve blank field around the focal subject.'],
      techniques: ['laurel geometry', 'pediment frame', 'shallow relief', 'stone or vellum'],
      constraints: ['Avoid Baroque swirl and theatrical asymmetry.', 'Do not use every classical symbol at once.'],
      critic: ['Does proportion carry more weight than decoration?', 'Is the classical vocabulary internally coherent?'],
    }),
    register('historical-ornament', {
      id: 'baroque-drama', label: 'Baroque drama', description: 'Theatrical diagonals, deep relief, scroll movement, and forceful chiaroscuro contained by a dominant cartouche.',
      promptSignals: ['baroque', 'theatrical', 'scrollwork', 'lavish', 'chiaroscuro'], compatibleRoles: ['hero-object', 'editorial-illustration', 'background-field'],
      defaults: { representation: 'representational', depth: 'volumetric', materiality: 'skeuomorphic', detail: 'hero', lighting: 'dramatic', texture: 'grain' },
      signature: 'A deep central cartouche erupts along one diagonal through scroll, foliage, and dramatic light while the outer frame retains symmetry.',
      construction: ['Set one theatrical diagonal and central cartouche.', 'Layer large scroll masses before foliage and small flourishes.', 'Model deep relief with one hard directional light.'],
      techniques: ['deep cartouche', 'scroll mass', 'gilded relief', 'tenebrist light'],
      constraints: ['Do not distribute equal detail everywhere.', 'Keep the focal cartouche readable beneath ornament.'],
      critic: ['Is there a dominant theatrical movement?', 'Does lighting reveal the relief hierarchy?'],
    }),
    register('historical-ornament', {
      id: 'regency-refinement', label: 'Regency refinement', description: 'Fine rules, restrained florals, cameo forms, and elegant invitation-like spacing.',
      promptSignals: ['regency', 'cameo', 'invitation', 'refined', 'fine ornament'], compatibleRoles: ['editorial-illustration', 'pattern', 'hero-object'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'A fine symmetrical rule system holds one cameo or emblem, sparse floral corners, and substantial paper field.',
      construction: ['Establish a fine-line rectangular or oval frame.', 'Place one cameo-scale focal emblem.', 'Add sparse mirrored florals only at structural junctions.'],
      techniques: ['cameo silhouette', 'fine engraved rule', 'corner floral', 'paper emboss'],
      constraints: ['Avoid Victorian density.', 'Keep line weight delicate but reproducible.'],
      critic: ['Does the empty field feel intentional?', 'Are flourishes attached to the frame structure?'],
    }),
    register('historical-ornament', {
      id: 'victorian-density', label: 'Victorian density', description: 'Layered borders, engraved flora, labels, ribbons, and industrial-print richness with strict nesting.',
      promptSignals: ['victorian', 'engraved', 'ornate label', 'apothecary', 'dense border'], compatibleRoles: ['hero-object', 'editorial-illustration', 'pattern'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'dramatic', texture: 'stipple' },
      signature: 'Nested borders, an engraved central subject, and ribboned labels build density through concentric hierarchy rather than random fill.',
      construction: ['Build three nested border levels with decreasing weight.', 'Place the engraved subject and label cartouche on the same axis.', 'Fill remaining structural zones with flora, hatching, or stipple.'],
      techniques: ['nested border', 'engraved hatch', 'ribbon label', 'botanical infill'],
      constraints: ['Do not sacrifice the central subject to border density.', 'Use a repeatable motif grammar rather than clip-art miscellany.'],
      critic: ['Can the nesting hierarchy be counted?', 'Does detail remain legible at final size?'],
    }),
  ],
}

const organicDecorative: BenchArtFamily = {
  id: 'organic-decorative', version: BENCH_ART_REGISTER_VERSION, label: 'Organic Decorative',
  description: 'Nature-led illustration structured through living curves, botanical growth, soft material, and purposeful asymmetry.',
  grammar: ['Derive curves and motifs from a declared natural growth logic.', 'Balance organic irregularity with a readable focal structure.', 'Keep botanical and material references specific to the subject.'],
  constraints: ['Do not use arbitrary blobs as a substitute for organic construction.', 'Avoid generic leaf scatter.'],
  axisAllowlist: {
    representation: ['stylized', 'representational'], depth: ['flat', 'layered', 'volumetric'], materiality: ['clean', 'tactile'],
    detail: ['editorial', 'hero'], lighting: ['flat', 'studio'], texture: ['clean', 'grain', 'stipple'],
  },
  registers: [
    register('organic-decorative', {
      id: 'art-nouveau', label: 'Art Nouveau', description: 'Whiplash curves, integrated botanical frames, elongated figures, and unified type-image rhythm.',
      promptSignals: ['art nouveau', 'mucha', 'whiplash curve', 'floral poster', 'organic frame'], compatibleRoles: ['editorial-illustration', 'hero-object', 'pattern'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'flat', texture: 'grain' },
      signature: 'One whiplash curve binds an elongated focal subject to a botanical frame and nested halo.',
      construction: ['Establish the long S-curve linking figure and frame.', 'Build a halo or cartouche behind the focal subject.', 'Grow botanical border elements from the structural curve.'],
      techniques: ['whiplash curve', 'botanical frame', 'halo geometry', 'flat decorative planes'],
      constraints: ['Do not reduce the style to floral wallpaper.', 'Keep figure, frame, and ornament rhythmically connected.'],
      critic: ['Can one curve be traced through the composition?', 'Do botanicals grow from structure?'],
    }),
    register('organic-decorative', {
      id: 'biomorphic', label: 'Biomorphic', description: 'Cellular, anatomical, and geological forms organized as a contemporary flowing field.',
      promptSignals: ['biomorphic', 'cellular', 'organic abstract', 'anatomical', 'flowing shape'], compatibleRoles: ['background-field', 'editorial-illustration', 'pattern'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'clean', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'A small number of interlocking living masses form membranes, cavities, and connective channels around one focal cell.',
      construction: ['Choose a biological or geological source logic.', 'Build primary masses and negative cavities as paired shapes.', 'Connect them through a limited membrane or channel system.'],
      techniques: ['membrane contour', 'cellular cavity', 'metaball overlap', 'organic channel'],
      constraints: ['Avoid undifferentiated blob fields.', 'Keep one dominant organism or focal cell.'],
      critic: ['Does the field imply a living system?', 'Are negative spaces as intentional as positive masses?'],
    }),
    register('organic-decorative', {
      id: 'cottage-botanical', label: 'Cottage botanical', description: 'Specific garden species, hand-drawn domestic objects, and soft paper texture arranged as a warm field study.',
      promptSignals: ['cottagecore', 'cottage botanical', 'garden', 'pastoral', 'herbarium'], compatibleRoles: ['editorial-illustration', 'character', 'pattern', 'collection'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'studio', texture: 'grain' },
      signature: 'A named plant or domestic subject anchors a loose herbarium arrangement with small provenance labels and visible paper.',
      construction: ['Select specific species and one domestic context.', 'Draw the main specimen before small tools, insects, or labels.', 'Arrange secondary evidence loosely but preserve a clear specimen hierarchy.'],
      techniques: ['botanical contour', 'paper grain', 'herbarium label', 'domestic still life'],
      constraints: ['Do not use generic five-petal flowers.', 'Avoid turning warmth into low-contrast illegibility.'],
      critic: ['Are the plants specific enough to recognize?', 'Does the arrangement feel collected rather than scattered?'],
    }),
    register('organic-decorative', {
      id: 'japandi-natural', label: 'Japandi natural', description: 'Japanese restraint and Scandinavian warmth expressed through simple craft forms, wood, paper, and asymmetrical calm.',
      promptSignals: ['japandi', 'natural minimal', 'scandinavian japanese', 'wabi-sabi', 'quiet craft'], compatibleRoles: ['hero-object', 'editorial-illustration', 'background-field'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'studio', texture: 'clean' },
      signature: 'One quiet crafted object sits off-center in a broad paper field, balanced by a restrained natural counterform.',
      construction: ['Choose one functional crafted object as the focal mass.', 'Place it asymmetrically with generous negative field.', 'Add one natural counterform and subtle wood, fiber, or ceramic material cue.'],
      techniques: ['paper field', 'wood grain', 'ceramic matte', 'asymmetrical balance'],
      constraints: ['Do not add generic zen symbols.', 'Keep ornament below the level of material detail.'],
      critic: ['Does restraint feel composed rather than empty?', 'Are material cues subtle and specific?'],
    }),
  ],
}

const digitalNostalgia: BenchArtFamily = {
  id: 'digital-nostalgia', version: BENCH_ART_REGISTER_VERSION, label: 'Digital Nostalgia',
  description: 'Historically specific digital image languages constructed from period display constraints, interface artifacts, and synthetic color.',
  grammar: ['Choose one technological era and honor its display constraints.', 'Build artifacts from the underlying pixel, scan, window, or signal system.', 'Use nostalgia as structure rather than a random retro object collage.'],
  constraints: ['Do not mix decades indiscriminately.', 'Do not use a neon gradient as the sole style signal.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized', 'representational'], depth: ['flat', 'layered', 'volumetric'], materiality: ['clean'],
    detail: ['icon', 'editorial', 'hero'], lighting: ['flat', 'dramatic'], texture: ['clean', 'grain', 'pixel', 'collage'],
  },
  registers: [
    register('digital-nostalgia', {
      id: 'pixel-art', label: 'Pixel art', description: 'Resolution-bound sprite construction with deliberate clusters, palette economy, and no accidental vector smoothness.',
      promptSignals: ['pixel art', '8-bit', '16-bit', 'sprite', 'bitmap'], compatibleRoles: ['icon-system', 'character', 'editorial-illustration', 'pattern'],
      defaults: { representation: 'stylized', depth: 'flat', materiality: 'clean', detail: 'icon', lighting: 'flat', texture: 'pixel' },
      signature: 'A fixed low-resolution grid produces clustered pixels, stepped diagonals, and a limited palette that survives nearest-neighbor enlargement.',
      construction: ['Declare the working pixel grid before drawing.', 'Block silhouette and clusters without subpixel curves.', 'Use a compact indexed palette and intentional dithering only where needed.'],
      techniques: ['pixel clusters', 'indexed palette', 'nearest-neighbor scale', 'ordered dithering'],
      constraints: ['Never blur or antialias pixel edges.', 'Do not trace smooth vector forms and merely apply a mosaic filter.'],
      critic: ['Do clusters read at native resolution?', 'Are diagonals intentionally stepped?'],
    }),
    register('digital-nostalgia', {
      id: 'y2k', label: 'Y2K', description: 'Turn-of-millennium techno optimism through chrome, translucent plastic, bubbly type forms, and compact digital collage.',
      promptSignals: ['y2k', 'year 2000', 'chrome', 'bubble tech', 'millennium'], compatibleRoles: ['hero-object', 'editorial-illustration', 'background-field'],
      defaults: { representation: 'stylized', depth: 'volumetric', materiality: 'clean', detail: 'editorial', lighting: 'dramatic', texture: 'collage' },
      signature: 'One chrome or translucent focal form floats inside a compact interface collage of bubbles, stars, and optimistic micro-tech.',
      construction: ['Build the chrome or clear-plastic focal form first.', 'Frame it with two or three period interface or sticker devices.', 'Use highlights and lens effects to imply synthetic optimism.'],
      techniques: ['chrome gradient', 'clear plastic', 'bubble geometry', 'micro-interface collage'],
      constraints: ['Do not collapse Y2K into vaporwave.', 'Keep the collage compact enough to preserve a focal object.'],
      critic: ['Does it feel technologically optimistic?', 'Is the period closer to 1999 than generic cyberpunk?'],
    }),
    register('digital-nostalgia', {
      id: 'synthwave', label: 'Synthwave', description: '1980s cinematic retrofuture with horizon grid, sunset geometry, chrome silhouette, and controlled neon depth.',
      promptSignals: ['synthwave', '80s neon', 'sunset grid', 'outrun', 'retro arcade'], compatibleRoles: ['background-field', 'hero-object', 'editorial-illustration'],
      defaults: { representation: 'stylized', depth: 'volumetric', materiality: 'clean', detail: 'editorial', lighting: 'dramatic', texture: 'clean' },
      signature: 'A horizon grid converges behind one dark chrome silhouette and a banded synthetic sun, producing explicit near/mid/far depth.',
      construction: ['Set the horizon and converging ground grid.', 'Place one strong silhouette across the horizon.', 'Build the sun and restrained neon rim light behind it.'],
      techniques: ['perspective grid', 'banded sun', 'chrome silhouette', 'neon rim'],
      constraints: ['Do not add palm trees unless demanded by the subject.', 'Limit competing neon accents.'],
      critic: ['Are foreground, horizon, and sky distinct?', 'Does the silhouette remain dominant?'],
    }),
    register('digital-nostalgia', {
      id: 'vaporwave', label: 'Vaporwave', description: 'Internet-born consumer nostalgia built from classical fragments, obsolete interfaces, compression artifacts, and ironic spatial collage.',
      promptSignals: ['vaporwave', 'mallsoft', 'obsolete computer', 'greek bust', 'consumer nostalgia'], compatibleRoles: ['editorial-illustration', 'background-field', 'collection'],
      defaults: { representation: 'stylized', depth: 'layered', materiality: 'clean', detail: 'hero', lighting: 'dramatic', texture: 'collage' },
      signature: 'A displaced classical or consumer object intersects an obsolete interface plane and broken synthetic landscape with intentional irony.',
      construction: ['Choose one consumer-era artifact or classical fragment.', 'Place it against an obsolete desktop, grid, or synthetic landscape plane.', 'Use compression, scan, or duplication artifacts to fracture—not conceal—the subject.'],
      techniques: ['classical fragment', 'obsolete UI', 'signal duplication', 'consumer collage'],
      constraints: ['Do not use Greek busts as an automatic checkbox.', 'Preserve a readable conceptual juxtaposition.'],
      critic: ['What consumer or technological idea is being made strange?', 'Does the collage have more than nostalgic color?'],
    }),
  ],
}

const collageCounterculture: BenchArtFamily = {
  id: 'collage-counterculture', version: BENCH_ART_REGISTER_VERSION, label: 'Collage & Counterculture',
  description: 'Assemblage-led illustration that gains meaning through material juxtaposition, rupture, found fragments, and controlled rule breaking.',
  grammar: ['Define the conceptual collision before collecting fragments.', 'Treat every fragment as a named material layer with an attributable role.', 'Use rupture to direct attention, not to evade hierarchy.'],
  constraints: ['Do not assemble unlicensed found imagery.', 'Do not confuse random overlap with countercultural meaning.'],
  axisAllowlist: {
    representation: ['symbolic', 'stylized', 'representational'], depth: ['flat', 'layered'], materiality: ['clean', 'tactile'],
    detail: ['editorial', 'hero'], lighting: ['flat', 'dramatic'], texture: ['clean', 'grain', 'halftone', 'collage'],
  },
  registers: [
    register('collage-counterculture', {
      id: 'scrapbook', label: 'Scrapbook', description: 'Personal analog assembly through paper scraps, handwriting, tape, keepsakes, and chronological intimacy.',
      promptSignals: ['scrapbook', 'memory book', 'tape', 'personal collage', 'journal'], compatibleRoles: ['editorial-illustration', 'collection', 'background-field'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'editorial', lighting: 'flat', texture: 'collage' },
      signature: 'One primary keepsake anchors overlapping paper, tape, annotations, and two or three secondary memories along a readable chronology.',
      construction: ['Choose the primary keepsake and chronological idea.', 'Layer paper, photograph placeholder, tape, and annotation as separate materials.', 'Use rotation and overlap to imply handling while preserving the primary item.'],
      techniques: ['torn paper', 'tape strip', 'hand annotation', 'keepsake overlap'],
      constraints: ['Do not use personal-photo placeholders as meaningless gray boxes.', 'Limit rotations to maintain reading order.'],
      critic: ['Is there a believable memory or chronology?', 'Does each material layer feel physically placed?'],
    }),
    register('collage-counterculture', {
      id: 'mixed-media', label: 'Mixed media', description: 'A deliberate collision of vector drawing, paint, texture, type, and governed raster fragments.',
      promptSignals: ['mixed media', 'paint collage', 'photo illustration', 'layered media', 'assemblage'], compatibleRoles: ['editorial-illustration', 'hero-object', 'background-field'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'dramatic', texture: 'collage' },
      signature: 'Two materially different media describe different semantic layers and meet at one purposeful rupture.',
      construction: ['Assign each idea to a medium before composing.', 'Build a strong vector or painted base silhouette.', 'Introduce one licensed raster or paper fragment where material contrast carries meaning.'],
      techniques: ['vector-paint boundary', 'paper mask', 'governed raster fragment', 'type-image rupture'],
      constraints: ['Use no more than three dominant media.', 'Never hide weak composition behind texture volume.'],
      critic: ['Why is each medium present?', 'Does the rupture clarify the concept?'],
    }),
    register('collage-counterculture', {
      id: 'anti-design', label: 'Anti-design', description: 'Intentional violation of polish through collisions, awkward hierarchy, and exposed construction that remains communicative.',
      promptSignals: ['anti-design', 'awkward', 'rule breaking', 'experimental', 'clashing'], compatibleRoles: ['editorial-illustration', 'background-field', 'collection'],
      defaults: { representation: 'symbolic', depth: 'flat', materiality: 'clean', detail: 'hero', lighting: 'flat', texture: 'collage' },
      signature: 'One conventional grid is visibly broken by a controlled collision while a surviving reading path proves the violation is intentional.',
      construction: ['Establish the conventional alignment or hierarchy being opposed.', 'Break it once through scale, overlap, crop, or clashing system.', 'Retain one unmistakable reading path or focal message.'],
      techniques: ['controlled collision', 'exposed guide', 'hostile crop', 'scale discontinuity'],
      constraints: ['Do not use randomness as a design rationale.', 'Never break accessibility-critical legibility.'],
      critic: ['Can the broken rule be named?', 'Does communication survive the violation?'],
    }),
    register('collage-counterculture', {
      id: 'surreal-assemblage', label: 'Surreal assemblage', description: 'Dream-logic juxtaposition of recognizable objects through coherent scale, shadow, and conceptual transformation.',
      promptSignals: ['surrealism', 'surreal assemblage', 'dream logic', 'impossible object', 'uncanny collage'], compatibleRoles: ['editorial-illustration', 'hero-object'],
      defaults: { representation: 'representational', depth: 'layered', materiality: 'tactile', detail: 'hero', lighting: 'dramatic', texture: 'collage' },
      signature: 'Two ordinary recognizable objects combine through one impossible physical relationship rendered with internally coherent light and scale.',
      construction: ['State the conceptual relationship between two ordinary objects.', 'Choose the exact seam, containment, substitution, or scale transformation.', 'Unify the impossible assembly with one light, ground plane, and cast-shadow logic.'],
      techniques: ['object substitution', 'impossible containment', 'scale rupture', 'unified cast shadow'],
      constraints: ['Do not merely place unrelated objects side by side.', 'Keep both source objects recognizable.'],
      critic: ['Can the impossible relationship be stated in one sentence?', 'Does physical coherence make the impossibility convincing?'],
    }),
  ],
}

export const BENCH_ART_FAMILIES: readonly BenchArtFamily[] = Object.freeze([
  characterCartoon,
  printmakingInk,
  technicalInformation,
  mechanicalRetrofuture,
  historicalOrnament,
  organicDecorative,
  digitalNostalgia,
  collageCounterculture,
])

export const BENCH_ART_REGISTERS: readonly BenchArtRegister[] = Object.freeze(
  BENCH_ART_FAMILIES.flatMap((family) => family.registers),
)

/** Runtime validation for API and adapter startup. Tests exercise the same invariant set, but
 * callers that load a generated or patched catalog can fail closed before any model work begins. */
export function validateBenchArtCatalog(
  families: readonly BenchArtFamily[] = BENCH_ART_FAMILIES,
): readonly string[] {
  const issues: string[] = []
  const familyIds = new Set<string>()
  const registerIds = new Set<string>()
  const signatures = new Set<string>()
  for (const family of families) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(family.id)) issues.push(`Invalid family id: ${family.id}`)
    if (familyIds.has(family.id)) issues.push(`Duplicate family id: ${family.id}`)
    familyIds.add(family.id)
    if (family.registers.length !== 4) issues.push(`Family ${family.id} must declare exactly four registers`)
    if (family.grammar.length < 3 || family.constraints.length < 2) issues.push(`Family ${family.id} has an incomplete grammar`)
    for (const item of family.registers) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id)) issues.push(`Invalid register id: ${item.id}`)
      if (registerIds.has(item.id)) issues.push(`Duplicate register id: ${item.id}`)
      registerIds.add(item.id)
      if (item.familyId !== family.id) issues.push(`Register ${item.id} has mismatched family ${item.familyId}`)
      if (signatures.has(item.signature)) issues.push(`Duplicate register signature: ${item.id}`)
      signatures.add(item.signature)
      if (item.construction.length < 3 || item.techniques.length < 4 || item.constraints.length < 2 || item.critic.length < 2) {
        issues.push(`Register ${item.id} has an incomplete construction contract`)
      }
      for (const [axis, value] of Object.entries(item.defaults)) {
        const allowlist = family.axisAllowlist[axis as keyof AxisAllowlist] as readonly string[]
        if (!allowlist.includes(value)) issues.push(`Register ${item.id} default ${axis}=${value} is outside its family bounds`)
      }
    }
  }
  if (familyIds.size !== BENCH_ART_FAMILY_IDS.length) issues.push(`Expected ${BENCH_ART_FAMILY_IDS.length} art families, received ${familyIds.size}`)
  if (registerIds.size !== BENCH_ART_FAMILY_IDS.length * 4) issues.push(`Expected ${BENCH_ART_FAMILY_IDS.length * 4} art registers, received ${registerIds.size}`)
  return Object.freeze(issues)
}

const FAMILY_BY_ID = new Map(BENCH_ART_FAMILIES.map((family) => [family.id, family]))
const REGISTER_BY_ID = new Map(BENCH_ART_REGISTERS.map((item) => [item.id, item]))
const FAMILY_DEFAULT_REGISTER: Readonly<Record<BenchArtFamilyId, string>> = Object.freeze({
  'character-cartoon': 'rubber-hose',
  'printmaking-ink': 'risograph',
  'technical-information': 'blueprint',
  'mechanical-retrofuture': 'steampunk',
  'historical-ornament': 'neoclassical-restraint',
  'organic-decorative': 'art-nouveau',
  'digital-nostalgia': 'pixel-art',
  'collage-counterculture': 'scrapbook',
})
const ROLE_DEFAULT_REGISTER: Readonly<Record<BenchAssetRole, string>> = Object.freeze({
  'hero-object': 'isometric',
  'editorial-illustration': 'monoline',
  character: 'kawaii-mascot',
  diagram: 'blueprint',
  'icon-system': 'pictogram',
  'background-field': 'biomorphic',
  pattern: 'risograph',
  collection: 'scrapbook',
})

export function getBenchArtFamily(id: BenchArtFamilyId): BenchArtFamily {
  const family = FAMILY_BY_ID.get(id)
  if (!family) throw new Error(`Unknown Bench art family "${id}"`)
  return family
}

export function getBenchArtRegister(id: string): BenchArtRegister {
  const item = REGISTER_BY_ID.get(id)
  if (!item) throw new Error(`Unknown Bench art register "${id}"`)
  return item
}

function normalizePrompt(value: string): string {
  return ` ${value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `
}

function containsSignal(prompt: string, signal: string): boolean {
  return prompt.includes(` ${signal.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `)
}

export function shortlistBenchArtStyles(input: BenchArtStyleSelectionInput): readonly BenchArtStyleCandidate[] {
  if (!(BENCH_ASSET_ROLES as readonly string[]).includes(input.role)) {
    throw new Error(`Unknown Bench asset role "${input.role}"`)
  }
  if (input.intent?.familyId && !FAMILY_BY_ID.has(input.intent.familyId)) {
    throw new Error(`Unknown Bench art family "${input.intent.familyId}"`)
  }
  const explicit = input.intent?.registerId ? getBenchArtRegister(input.intent.registerId) : undefined
  if (explicit && input.intent?.familyId && explicit.familyId !== input.intent.familyId) {
    throw new Error(`Bench art register "${explicit.id}" belongs to "${explicit.familyId}", not "${input.intent.familyId}"`)
  }
  const prompt = normalizePrompt(input.prompt)
  const candidates = BENCH_ART_REGISTERS.map((item): BenchArtStyleCandidate => {
    let score = 0
    const evidence: string[] = []
    if (input.intent?.familyId === item.familyId) { score += 4; evidence.push('family-intent') }
    if (explicit?.id === item.id) { score += 12; evidence.push('register-intent') }
    if (item.compatibleRoles.includes(input.role)) { score += 1.5; evidence.push(`role:${input.role}`) }
    if (!explicit && input.intent?.familyId && FAMILY_DEFAULT_REGISTER[input.intent.familyId] === item.id) {
      score += 0.5
      evidence.push('family-fallback')
    }
    if (!explicit && !input.intent?.familyId && ROLE_DEFAULT_REGISTER[input.role] === item.id) {
      score += 0.5
      evidence.push('role-fallback')
    }
    for (const signal of item.promptSignals) {
      if (!containsSignal(prompt, signal)) continue
      score += 1
      evidence.push(`signal:${signal}`)
    }
    return { familyId: item.familyId, registerId: item.id, score, evidence }
  })
  const ranked = candidates.sort((a, b) => b.score - a.score || a.registerId.localeCompare(b.registerId))
  const positive = ranked.filter((item) => item.score > 0)
  if (positive.length > 0) return Object.freeze(positive.slice(0, 2))
  const fallback = getBenchArtRegister('monoline')
  return Object.freeze([{ familyId: fallback.familyId, registerId: fallback.id, score: 0, evidence: ['canonical-fallback'] }])
}

const ORDINAL_AXES = { representation: REPRESENTATION, depth: DEPTH, materiality: MATERIALITY, detail: DETAIL, lighting: LIGHTING } as const

function nearestOrdinal<K extends keyof typeof ORDINAL_AXES>(
  key: K,
  requested: BenchArtStyleAxes[K],
  allowed: readonly BenchArtStyleAxes[K][],
  fallback: BenchArtStyleAxes[K],
): BenchArtStyleAxes[K] {
  if (allowed.includes(requested)) return requested
  const order = ORDINAL_AXES[key]
  const requestedIndex = order.indexOf(requested as never)
  return [...allowed].sort((a, b) => {
    const da = Math.abs(order.indexOf(a as never) - requestedIndex)
    const db = Math.abs(order.indexOf(b as never) - requestedIndex)
    return da - db || order.indexOf(a as never) - order.indexOf(b as never)
  })[0] ?? fallback
}

function resolveAxes(registerValue: BenchArtRegister, requested: Partial<BenchArtStyleAxes> = {}): BenchArtStyleAxes {
  const family = getBenchArtFamily(registerValue.familyId)
  return {
    representation: nearestOrdinal('representation', requested.representation ?? registerValue.defaults.representation, family.axisAllowlist.representation, registerValue.defaults.representation),
    depth: nearestOrdinal('depth', requested.depth ?? registerValue.defaults.depth, family.axisAllowlist.depth, registerValue.defaults.depth),
    materiality: nearestOrdinal('materiality', requested.materiality ?? registerValue.defaults.materiality, family.axisAllowlist.materiality, registerValue.defaults.materiality),
    detail: nearestOrdinal('detail', requested.detail ?? registerValue.defaults.detail, family.axisAllowlist.detail, registerValue.defaults.detail),
    lighting: nearestOrdinal('lighting', requested.lighting ?? registerValue.defaults.lighting, family.axisAllowlist.lighting, registerValue.defaults.lighting),
    texture: family.axisAllowlist.texture.includes(requested.texture ?? registerValue.defaults.texture)
      ? requested.texture ?? registerValue.defaults.texture
      : registerValue.defaults.texture,
  }
}

export function commitBenchArtStyle(input: BenchArtStyleSelectionInput): BenchArtStyleCommitment {
  const shortlist = shortlistBenchArtStyles(input)
  const chosen = input.intent?.registerId ? getBenchArtRegister(input.intent.registerId) : getBenchArtRegister(shortlist[0]!.registerId)
  return Object.freeze({
    schemaVersion: BENCH_ART_STYLE_SCHEMA_VERSION,
    familyId: chosen.familyId,
    registerId: chosen.id,
    registerVersion: chosen.version,
    selectionSource: input.intent?.registerId ? 'register' : input.intent?.familyId ? 'family' : 'auto',
    axes: Object.freeze(resolveAxes(chosen, input.intent?.axes)),
    shortlist,
  })
}

function bullets(label: string, entries: readonly string[]): string {
  return `${label}:\n${entries.map((entry) => `- ${entry}`).join('\n')}`
}

export function compileBenchArtStylePrompt(commitment: BenchArtStyleCommitment): string {
  const family = getBenchArtFamily(commitment.familyId)
  const item = getBenchArtRegister(commitment.registerId)
  if (item.familyId !== family.id) throw new Error('Bench art commitment family/register mismatch')
  const axes = Object.entries(commitment.axes).map(([key, value]) => `${key}=${value}`).join(', ')
  return [
    `## Committed Bench art style ${item.id}@${item.version}`,
    `Family: ${family.label} (${family.id}). Register: ${item.label}.`,
    `Resolved axes: ${axes}.`,
    `SIGNATURE MOVE: ${item.signature}`,
    bullets('FAMILY GRAMMAR', family.grammar),
    bullets('REGISTER CONSTRUCTION', item.construction),
    bullets('AVAILABLE TECHNIQUES', item.techniques),
    bullets('NON-NEGOTIABLE CONSTRAINTS', [...family.constraints, ...item.constraints]),
    bullets('SELF-CRITIC', item.critic),
    'The register is a construction commitment, not a palette preset. Preserve its signature move in the authored IR.',
  ].join('\n\n')
}

// Retain the complete axis vocabularies in the public contract for UI/schema consumers.
export const BENCH_ART_AXIS_VALUES = Object.freeze({
  representation: REPRESENTATION,
  depth: DEPTH,
  materiality: MATERIALITY,
  detail: DETAIL,
  lighting: LIGHTING,
  texture: TEXTURE,
})
