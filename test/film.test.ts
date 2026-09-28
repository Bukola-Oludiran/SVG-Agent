import { describe, it, expect } from 'vitest';
import { parseFilm, evaluateFilm, totalFrames, bakeAttachment } from '../src/film/core';
import { emptyMotion, compileMotion } from '../src/motion/core';
const fixture = () => ({ version: 1, id: 'film', title: 'test', width: 1280, height: 720, fps: 24, background: '#faf4e7', projects: { a: { version: 1, source: { kind: 'svg', text: '<svg/>' }, asset: { kind: 'svg', source: '<svg><g id="hand"/><g id="letter"/></svg>' }, motion: emptyMotion() } }, shots: ['one', 'two', 'three'].map(id => ({ id, project: 'a', durationFrames: 192, camera: [{ frame: 0, x: 640, y: 360, scale: 1 }, { frame: 191, x: 700, y: 360, scale: 2 }], visibility: [{ frame: 0, target: 'letter', visible: false }, { frame: 24, target: 'letter', visible: true }] })) });
describe('film evaluation', () => {
    it('defines cut boundaries and the held endpoint exactly', () => { const p = parseFilm(fixture()); expect(totalFrames(p)).toBe(576); for (const [frame, index, local] of [[0, 0, 0], [191, 0, 191], [192, 1, 0], [384, 2, 0], [575, 2, 191], [576, 2, 191], [-1, 0, 0]]) {
        const s = evaluateFilm(p, frame!);
        expect([s.shotIndex, s.localFrame]).toEqual([index, local]);
    } });
    it('is independent of direct, forward, and backward evaluation', () => { const p = parseFilm(fixture()); const before = JSON.stringify(p); const samples = Array.from({ length: 576 }, (_, f) => evaluateFilm(p, f)); for (const f of [575, 24, 192, 0, 384, 191, 23, 24])
        expect(evaluateFilm(p, f)).toEqual(samples[f]); expect(JSON.stringify(p)).toBe(before); expect(evaluateFilm(p, 23).visibility.letter).toBe(false); expect(evaluateFilm(p, 24).visibility.letter).toBe(true); expect(parseFilm(JSON.parse(JSON.stringify(p)))).toEqual(p); });
    it('rejects duplicate IDs, missing projects, bad keys and conflicts', () => { const p = fixture(); p.shots[1]!.id = 'one'; expect(() => parseFilm(p)).toThrow('Duplicate'); p.shots[1]!.id = 'two'; p.shots[0]!.project = 'missing'; expect(() => parseFilm(p)).toThrow('Missing'); p.shots[0]!.project = 'a'; p.shots[0]!.camera[0]!.frame = 1; expect(() => parseFilm(p)).toThrow('frame-zero'); p.shots[0]!.camera[0]!.frame = 0; p.projects.a.motion.tracks.push({ id: 'opacity', target: 'letter', property: 'opacity', keys: [{ time: 0, value: 1 }] }); expect(() => parseFilm(p)).toThrow('conflict'); });
    it('rejects unknown cue targets, negative duration and unsupported versions', () => { const p = fixture(); p.shots[0]!.visibility[0]!.target = 'missing'; expect(() => parseFilm(p)).toThrow('Unknown'); expect(() => parseFilm({ ...fixture(), version: 2 })).toThrow(); const q = fixture(); q.shots[0]!.durationFrames = -1; expect(() => parseFilm(q)).toThrow(); expect(() => evaluateFilm(parseFilm(fixture()), NaN)).toThrow(); });
    it('bakes a held prop at every film frame without sign errors', () => { const tracks = bakeAttachment({ target: 'letter', fps: 24, startFrame: 0, endFrame: 48, rest: [10, 20], offset: [5, -3], anchor: f => [f * 2, 40 - f] }); const spec = emptyMotion(); spec.tracks = tracks; const c = compileMotion(spec); for (let f = 0; f <= 48; f++) {
        const s = c.sample(f / 24);
        const x = s.find(s => s.property === 'x')!.value, y = s.find(s => s.property === 'y')!.value;
        expect([10 + x, 20 - y]).toEqual([f * 2 + 5, 37 - f]);
    } });
});
