Act as an isolated blind visual evaluator. Judge only the supplied anonymous raster images.
Do not infer a hidden prompt, intended family, register, composition plan, or object identity.
Report only what the pixels independently communicate at primary and thumbnail sizes.
Evidence id: blind-2aa3357564f852584a6c5a6b123c800a
Images: frame-primary.png (768x768), frame-thumbnail.png (256x256)
Return strict JSON with: schemaVersion, evidenceId, primarySubject, secondarySubjects, action,
relationships[{from,to,type,confidence,evidence}], focalPoint, silhouetteCoherence (1-5),
sceneCoherence (1-5), recognizabilityConfidence (0-1), visibleDefects, and oneSentenceReading.
Low confidence is correct when identity or relationships are ambiguous. Do not guess the brief.