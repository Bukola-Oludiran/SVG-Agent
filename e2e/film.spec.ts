import { test, expect } from '@playwright/test';
function fixture() { const source = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect id="part" x="600" y="340" width="20" height="20" fill="#342820"/><circle id="cue" cx="700" cy="360" r="10"/></svg>'; const motion = { version: 1, seed: 1, previewDuration: 2, presets: [], sequences: [], tracks: [{ id: 'move', target: 'part', property: 'x', keys: [{ time: 0, value: 0 }, { time: 1, value: 100 }] }] }; return { version: 1, id: 'test', title: 'Film test', width: 1280, height: 720, fps: 24, background: '#faf4e7', projects: { a: { version: 1, source: { kind: 'svg', text: source }, asset: { kind: 'svg', source }, motion } }, shots: ['arrival', 'invitation', 'departure'].map((id, i) => ({ id, project: 'a', durationFrames: 48, motionStartFrame: 0, camera: [{ frame: 0, x: 640, y: 360, scale: i + 1 }], visibility: [{ frame: 0, target: 'cue', visible: false }, { frame: 24, target: 'cue', visible: true }] })) }; }
test.beforeEach(async ({ page }) => { await page.goto('/film.html'); await page.waitForFunction(() => !!(window as any).filmCapture); });
test('file import, exact cuts, cue restoration, and latest-seek-wins', async ({ page }) => {
    await page.locator('#open').setInputFiles({ name: 'film.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture())) });
    await expect(page.locator('#status')).toContainText('Ready');
    const result = await page.evaluate(async () => { const a = (window as any).filmCapture; await Promise.all([a.seek(4.5), a.seek(.5), a.seek(2)]); const atCut = a.player.time; await a.seek(1); const shown = [...document.querySelectorAll('#cue')].some(e => (e as HTMLElement).style.opacity === '1'); await a.seek(0); return { atCut, shown, hidden: [...document.querySelectorAll('#cue')].every(e => (e as HTMLElement).style.opacity !== '1'), errors: a.player.diagnostics }; });
    expect(result).toEqual({ atCut: 2, shown: true, hidden: true, errors: [] });
    await page.locator('#markers button').last().click();
    await expect(page.locator('#clock')).toContainText('departure');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#shot').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('departure.studio.json');
});
test('acting offsets remain in composition space across cameras and responsive sizes', async ({ page }) => {
    await page.evaluate(f => (window as any).filmCapture.load(f), fixture());
    const values = [];
    for (const width of [1400, 800]) {
        await page.setViewportSize({ width, height: 900 });
        for (const seconds of [1, 3, 5]) {
            await page.evaluate(t => (window as any).filmCapture.seek(t), seconds);
            values.push(await page.evaluate(() => { const rect = [...document.querySelectorAll('#part')].find(e => getComputedStyle(e).visibility === 'visible') as unknown as SVGGraphicsElement; return rect.transform.baseVal.consolidate()!.matrix.e; }));
        }
    }
    for (const value of values)
        expect(value).toBeCloseTo(100, 5);
});
test('play, pause, reduced motion, scrubbing and repeated cleanup', async ({ page }) => {
    await page.evaluate(f => (window as any).filmCapture.load(f), fixture());
    await page.locator('#play').click();
    await page.waitForFunction(() => (window as any).filmCapture.player.time > .1);
    await page.locator('#play').click();
    const t = await page.evaluate(() => (window as any).filmCapture.player.time);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => (window as any).filmCapture.player.time)).toBe(t);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#play').click();
    await expect(page.locator('#status')).toContainText('Reduced motion');
    await page.evaluate(() => (window as any).filmCapture.seek(3));
    expect(await page.evaluate(() => (window as any).filmCapture.player.time)).toBe(3);
    for (let i = 0; i < 4; i++)
        await page.evaluate(f => (window as any).filmCapture.load(f), fixture());
    expect(await page.locator('#stage > div').count()).toBe(1);
    expect(await page.locator('#stage svg').count()).toBeLessThanOrEqual(2);
    await page.evaluate(() => (window as any).filmCapture.player.destroy());
    await expect(page.locator('#stage')).toBeEmpty();
});
test('mesh and SVG shots share cut timing and bad textures fail visibly', async ({ page }) => {
    const f: any = fixture();
    f.projects.mesh = { version: 1, source: { kind: 'svg', text: '<svg/>' }, asset: { kind: 'mesh', width: 1280, height: 720, parts: [{ id: 'part', drawOrder: 0, rest: [-.1, -.1, .1, -.1, .1, .1, -.1, .1], uv: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3], texture: { format: 'rawRgba', width: 1, height: 1, data: '/wAA/w==' }, bones: [], skin: { indices: Array(16).fill(-1), weights: Array(16).fill(0), restWeights: [1, 1, 1, 1] } }] }, motion: { version: 1, seed: 1, previewDuration: 2, tracks: [], presets: [], sequences: [] } };
    f.shots[1].project = 'mesh';
    f.shots[1].visibility = [];
    await page.evaluate(f => (window as any).filmCapture.load(f), f);
    await page.evaluate(() => (window as any).filmCapture.seek(2));
    await expect(page.locator('#stage canvas')).toBeVisible();
    await page.evaluate(() => (window as any).filmCapture.seek(0));
    expect(await page.evaluate(() => (window as any).filmCapture.player.diagnostics)).toEqual([]);
    f.shots = [f.shots[1]];
    f.projects.mesh.asset.parts[0].texture = { format: 'png', width: 1, height: 1, data: 'broken' };
    const error = await page.evaluate(async (f) => { try {
        await (window as any).filmCapture.load(f);
        return '';
    }
    catch (e) {
        return String(e);
    } }, f);
    expect(error).not.toBe('');
    await expect(page.locator('#stage')).toBeEmpty();
});
test('off-screen suspension and reduced-motion changes preserve explicit seek access', async ({ page }) => {
    await page.evaluate(f => (window as any).filmCapture.load(f), fixture());
    await page.evaluate(() => (window as any).filmCapture.player.play());
    await page.waitForFunction(() => (window as any).filmCapture.player.time > .1);
    await page.evaluate(() => { document.getElementById('stage')!.style.transform = 'translateY(2500px)'; });
    await page.waitForTimeout(100);
    const a = await page.evaluate(() => (window as any).filmCapture.player.time);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => (window as any).filmCapture.player.time)).toBe(a);
    await page.evaluate(() => { document.getElementById('stage')!.style.transform = ''; });
    await page.waitForFunction(a => (window as any).filmCapture.player.time > a, a);
    const b = await page.evaluate(() => (window as any).filmCapture.player.time);
    expect(b - a).toBeLessThan(.15);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(100);
    const c = await page.evaluate(() => (window as any).filmCapture.player.time);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => (window as any).filmCapture.player.time)).toBe(c);
    await page.evaluate(() => (window as any).filmCapture.seek(4));
    expect(await page.evaluate(() => (window as any).filmCapture.player.time)).toBe(4);
});
test('WebGL failure is diagnostic and cannot count as a successful capture', async ({ page }) => {
    await page.evaluate(() => { const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type: any, ...args: any[]) { if (String(type).includes('webgl'))
        return null; return (original as any).call(this, type, ...args); } as any; });
    const f: any = fixture();
    f.projects = { mesh: { version: 1, source: { kind: 'svg', text: '<svg/>' }, asset: { kind: 'mesh', width: 1280, height: 720, parts: [{ id: 'part', drawOrder: 0, rest: [-.1, -.1, .1, -.1, .1, .1, -.1, .1], uv: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3], texture: { format: 'rawRgba', width: 1, height: 1, data: '/wAA/w==', rect: [600, 340, 20, 20] }, bones: [], skin: { indices: Array(16).fill(-1), weights: Array(16).fill(0), restWeights: [1, 1, 1, 1] } }] }, motion: { version: 1, seed: 1, previewDuration: 2, presets: [], tracks: [], sequences: [] } } };
    f.shots = [{ ...f.shots[0], project: 'mesh', visibility: [] }];
    await page.evaluate(f => (window as any).filmCapture.load(f), f);
    await expect(page.locator('#status')).toContainText('WebGL');
    const error = await page.evaluate(async () => { try {
        await (window as any).filmCapture.seek(1);
        return '';
    }
    catch (e) {
        return String(e);
    } });
    expect(error).toContain('webgl-unavailable');
    const pixels = await page.evaluate(() => { const c = document.querySelector('#stage canvas') as HTMLCanvasElement, ctx = c.getContext('2d')!; return { inside: [...ctx.getImageData(610, 350, 1, 1).data], outside: [...ctx.getImageData(10, 10, 1, 1).data] }; });
    expect(pixels.inside).toEqual([255, 0, 0, 255]);
    expect(pixels.outside[3]).toBe(0);
});
