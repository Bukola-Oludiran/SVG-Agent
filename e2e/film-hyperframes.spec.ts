import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
// The HyperFrames adapter: HyperFrames owns the clock and dispatches `hf-seek`; the film renders that frame.
const adapter = '/@fs' + resolve('src/film/hyperframes.ts');
function fixture() { const source = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect id="part" x="190" y="190" width="20" height="20" fill="#342820"/></svg>'; const motion = { version: 1, seed: 1, previewDuration: 2, presets: [], sequences: [], tracks: [{ id: 'move', target: 'part', property: 'x', keys: [{ time: 0, value: 0 }, { time: 1, value: 100 }] }] }; return { version: 1, id: 'hf', title: 'HyperFrames test', width: 400, height: 400, fps: 24, background: '#faf4e7', projects: { a: { version: 1, source: { kind: 'svg', text: source }, asset: { kind: 'svg', source }, motion } }, shots: [{ id: 'only', project: 'a', durationFrames: 48, motionStartFrame: 0, camera: [{ frame: 0, x: 200, y: 200, scale: 1 }], visibility: [] }] }; }
test.beforeEach(async ({ page }) => { await page.goto('/film.html'); });
test('hf-seek renders the offset film frame and hands HyperFrames a promise to wait on', async ({ page }) => {
    const result = await page.evaluate(async ({ adapter, film }) => {
        const { mountHyperFramesFilm } = await import(adapter);
        const host = document.createElement('div');
        host.style.cssText = 'position:absolute;inset:0;width:400px;height:400px';
        document.body.append(host);
        const mounted = mountHyperFramesFilm(host, film, { start: 1 });
        const x = () => (host.querySelector('#part') as unknown as SVGGraphicsElement).transform.baseVal.consolidate()?.matrix.e ?? 0;
        const seek = async (time: number) => {
            const waits: PromiseLike<unknown>[] = [];
            window.dispatchEvent(new CustomEvent('hf-seek', { detail: { time, waitUntil: (p: PromiseLike<unknown>) => waits.push(p) } }));
            await Promise.all(waits);
            return { waited: waits.length, x: x() };
        };
        const before = await seek(0.5), mid = await seek(1.5), end = await seek(2);
        mounted.destroy();
        return { before, mid, end };
    }, { adapter, film: fixture() });
    expect(result.before).toEqual({ waited: 1, x: 0 });
    expect(result.mid.waited).toBe(1);
    expect(result.mid.x).toBeCloseTo(50, 0);
    expect(result.end.x).toBeCloseTo(100, 5);
});
test('a hidden HyperFrames clip keeps the film hidden', async ({ page }) => {
    const visibility = await page.evaluate(async ({ adapter, film }) => {
        const { mountHyperFramesFilm } = await import(adapter);
        const host = document.createElement('div');
        host.style.cssText = 'position:absolute;inset:0;width:400px;height:400px;visibility:hidden';
        document.body.append(host);
        await mountHyperFramesFilm(host, film).ready;
        return getComputedStyle(host.querySelector('#part')!).visibility;
    }, { adapter, film: fixture() });
    expect(visibility).toBe('hidden');
});
test('an unsized container fails with a clear message', async ({ page }) => {
    const message = await page.evaluate(async ({ adapter, film }) => {
        const { mountHyperFramesFilm } = await import(adapter);
        const host = document.createElement('div');
        document.body.append(host);
        host.style.cssText = 'height:0';
        try { mountHyperFramesFilm(host, film); return 'no error'; }
        catch (e) { return String(e); }
    }, { adapter, film: fixture() });
    expect(message).toContain('position:absolute;inset:0');
});
