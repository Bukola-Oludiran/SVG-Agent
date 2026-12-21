#!/usr/bin/env node
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import {attachSound,writeSound} from './film-audio.mts';
import {resolveCues} from '../src/film/audio';
import {alignAction,holdAction,continuityReport,portableFilm} from '../src/film/revisions';
import { particleReport, particleSchema } from '../src/film/particles';
import { parseFilm, evaluateFilm, totalFrames } from '../src/film/core';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hash = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
async function main() {
    const [mode, input, output, ...args] = process.argv.slice(2);
    if (mode === 'course') {
        const {courseCommand} = await import('./course/cli.mts');
        return courseCommand(process.argv.slice(3));
    }
    if (mode === 'retake' || mode === 'retake-demo') {
        const {retakeCommand} = await import('./retake/cli.mts');
        await retakeCommand(mode, process.argv.slice(3));
        return;
    }
    if (mode === 'stage-demo' || mode === 'stage-build' || mode === 'stage-accept') {
        const {stageCommand} = await import('./stage/cli.mts');
        await stageCommand(mode, process.argv.slice(3));
        return;
    }
    if (mode === 'bend-demo' || mode === 'bend-build') {
        const {bendCommand} = await import('./bend/cli.mts');
        await bendCommand(mode, process.argv.slice(3));
        return;
    }
    if (mode === 'brake-demo' || mode === 'brake-build') {
        const {brakeCommand} = await import('./brake/cli.mts');
        brakeCommand(mode, process.argv.slice(3));
        return;
    }
    if (mode === 'overlap-demo' || mode === 'overlap-build') {
        const {overlapCommand} = await import('./performance/overlap-cli.mts');
        await overlapCommand(mode, process.argv.slice(3));
        return;
    }
    if (['weight-demo', 'weight-build', 'weight-meridian'].includes(mode!)) {
        const {weightCommand} = await import('./body/weight.mts');
        return weightCommand(mode!, process.argv.slice(3));
    }
    if (['motion-inspect', 'motion-demo', 'motion-undo', 'motion-reopen', 'motion-verdict'].includes(mode!)) {
        const {motionCommand} = await import('./review/motion-cli.mts');
        return motionCommand(mode!, process.argv.slice(3));
    }
    if (mode === 'joint-patch' || mode === 'joint-demo' || mode === 'joint-undo') {
        const {jointCommand} = await import('./review/joint-cli.mts');
        return jointCommand(mode, process.argv.slice(3));
    }
    if (mode === 'face-patch' || mode === 'face-demo' || mode === 'face-undo') {
        const {faceCommand} = await import('./review/face-cli.mts');
        return faceCommand(mode, process.argv.slice(3));
    }
    if (mode === 'coverage' || mode === 'coverage-demo') {
        const {coverageCommand} = await import('./review/coverage-cli.mts');
        return coverageCommand(mode, process.argv.slice(3));
    }
    if (mode === 'reach-path' || mode === 'reach-demo') {
        const {reachCommand} = await import('./review/reach-cli.mts');
        return reachCommand(mode, process.argv.slice(3));
    }
    if (mode === 'beats' || mode === 'beats-demo') {
        const {beatCommand} = await import('./review/beat-cli.mts');
        return beatCommand(mode, process.argv.slice(3));
    }
    if (mode === 'trace' || mode === 'trace-demo') {
        const {traceCommand} = await import('./review/trace-cli.mts');
        return traceCommand(mode, process.argv.slice(3));
    }
    if (mode === 'series') {
        const { command } = await import('./series/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'hybrid') {
        const { command } = await import('./hybrid/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'blender') {
        const { command } = await import('./blender/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'acting') {
        const { command } = await import('./catch/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'turn') {
        const { command } = await import('./turn/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'spatial') {
        const { command } = await import('./spatial/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'body') {
        const { command } = await import('./body/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode === 'dialogue') {
        const { command } = await import('./dialogue/cli.mts');
        return command(process.argv.slice(3));
    }
    if (mode?.startsWith('delivery-')) {
        const {command} = await import('./delivery/cli.mts');
        return command(mode,input,output,args);
    }
    if (mode?.startsWith('direction-')) {
        const {command} = await import('./direction/cli.mts');
        return command(mode,input,output,args);
    }
    if (mode === 'visual-review' || mode === 'visual-undo') {
        const { visualCommand } = await import('./review/visual-cli.mts');
        return visualCommand(mode, input, output, args[0]);
    }
    if (mode === 'acting' || mode?.startsWith('acting-')) {
        const {command} = await import('./acting/cli.mts');
        return command(mode,input,output,args);
    }
    if (mode?.startsWith('continuity-')) {
        const {command} = await import('./continuity/cli.mts');
        return command(mode,input,output,args);
    }
    if (!mode || !input || !['review','review-undo','sound','align','particles', 'light', 'camera', 'depth', 'preview', 'validate', 'inspect', 'capture', 'render', 'package', 'hyperframes','hold','portable'].includes(mode))
        throw Error('Usage: film-agent.mts course --help | retake-demo out archives | retake source.json journal.json preview|apply|undo|reopen out | stage-demo out archives | stage-build film.json staging.json out | stage-accept report.json decisions.json new.json | bend-demo out | bend-build plan.json out | brake-demo out | brake-build plan.json out | overlap-demo out | overlap-build timing.json out | weight-demo out | weight-build shift.json out | weight-meridian out | motion-demo out | motion-inspect film.json out inspection.json | motion-reopen study out | motion-undo revised.json undo.json new.json | motion-verdict study ballot.json new.json | joint-demo out archives | joint-patch film.json out joints.json | joint-undo revised.json undo.json new.json | face-demo out archives | face-patch film.json out patches.json | face-undo revised.json undo.json new.json | coverage film.json out checks.json [alternate.json] | coverage-demo out archives | reach-demo out [archives] | reach-path rest.json out rig.json edits.json | beats film.json out sheet.json [alternative.json] | beats-demo out archives | trace film.json out plan.json [alternate.json alternate-plan.json] | trace-demo out [archives] | series demo|inspect|preview|apply|render|compare | hybrid demo|inspect|bake|check | blender demo|export|inspect|bake|replay | acting demo|bake|inspect | turn demo|bake|inspect | spatial demo|bake|inspect | body demo|bake|inspect | review <film.json> <new-output-dir> <review.json> [--repair <finding-id|first>] | review-undo <repaired.json> <new.json> <undo.json> | sound <film.json> <new-output-dir> <recipe.json> | align <film.json> <new.json> <shot-id> <hold-frame> <action-frame> <cue-id> | particles <film.json> <new-output-dir> <recipe.json> <shot-id> | light <film.json> <new-output-dir> <lighting.json> | camera <film.json> <new-output-dir> <plan.json> | depth <film.json> <new-output-dir> <plan.json> | preview <film.json> <new-output-dir> <requests.json> | hold <film.json> <new.json> <shot-id> <local-frame> <frames> | portable <film.json> <new.json> | validate|inspect <film.json> | capture|render|package <film.json> <new-output-dir> [--frames 0,191,192] [--fresh-svg] [--verify-all] | hyperframes <film.json> <new-output-dir> [--start 0]');
    const source = await readFile(resolve(input), 'utf8'), film = parseFilm(JSON.parse(source)), count = totalFrames(film);
    if (mode === 'review' || mode === 'review-undo') {
        if (!args[0] || !output) throw Error('Supply an output and a review plan or undo record');
        const {reviewCommand, undoReview} = await import('./review/run.mts');
        const settings = JSON.parse(await readFile(resolve(args[0]), 'utf8'));
        if (mode === 'review-undo') {
            await writeFile(resolve(output), JSON.stringify(undoReview(film, settings)), {flag:'wx'});
        } else {
            if (args.length !== 1 && !(args.length === 3 && args[1] === '--repair')) throw Error('Specify --repair followed by a finding ID or first');
            await reviewCommand(film, settings, resolve(output), args[2]);
            const {writeViewer} = await import('./review/view.mts');
            await writeViewer(resolve(output));
        }
        return;
    }
    if (mode === 'sound') {
        if (!output || !args[0]) throw Error('Supply an output directory and sound recipe');
        const next=await attachSound(film,resolve(args[0]));
        await mkdir(resolve(output));
        const report=await writeSound(next,resolve(output));
        await writeFile(join(output,'film.project.json'),JSON.stringify(next),{flag:'wx'});
        console.log(JSON.stringify({output,...report}));
        return;
    }
    if (mode === 'align') {
        if (!output || args.length !== 4) throw Error('Supply a shot, hold frame, action frame and cue');
        const next=alignAction(film,args[0]!,Number(args[1]),Number(args[2]),args[3]!);
        await writeFile(resolve(output),JSON.stringify(next),{flag:'wx'});
        console.log(JSON.stringify({output,...resolveCues(next,next.audio!)}));
        return;
    }
    if (mode === 'hold' || mode === 'portable') {
        if (mode==='portable' && film.audio) console.warn('Compatible Film v1 omits audio. Keep the original project.');
        if (!output) throw Error('Missing output JSON path');
        if (mode === 'portable' && film.shots.some(s => s.particles))
            console.warn('Compatible Film v1 omits decorative particles. Keep the original project.');
        const result=mode==='hold' ? holdAction(film,args[0]??'',Number(args[1]),Number(args[2])) : portableFilm(film);
        await writeFile(resolve(output),JSON.stringify(result,null,2),{flag:'wx'});
        console.log(JSON.stringify({ok:true,output}));
        return;
    }
    if (mode === 'validate' || mode === 'inspect') {
        console.log(JSON.stringify({ ok: true, id: film.id, totalFrames: count, duration: count / film.fps, ...(film.audio && {sound:resolveCues(film,film.audio)}), ...(mode==='inspect'?{continuity:continuityReport(film)}:{}), shots: film.shots.map((s, i) => ({ id: s.id, start: film.shots.slice(0, i).reduce((n, s) => n + s.durationFrames, 0), frames: s.durationFrames, project: s.project, ...(s.particles && {particles:particleReport(s.particles)}) })) }));
        return;
    }
    if (!output)
        throw Error('Missing output directory');
    if (mode === 'particles') {
        const shot = film.shots.find(s => s.id === args[1]);
        if (!args[0] || !shot) throw Error('Supply a particle recipe and an existing shot ID');
        const recipe = particleSchema.parse(JSON.parse(await readFile(resolve(args[0]), 'utf8')));
        shot.particles = recipe;
        const report = { shot: shot.id, preview: particleReport(recipe, 'preview'), final: particleReport(recipe) };
        await mkdir(resolve(output));
        for (const [name, data] of Object.entries({'film.project': film, particles: recipe, report}))
            await writeFile(join(output, name + '.json'), JSON.stringify(data, null, 2), {flag:'wx'});
        console.log(JSON.stringify(report));
        return;
    }
    if (mode === 'light') {
        if (!args[0]) throw Error('Supply a lighting recipe');
        const { lightingPass } = await import('./lighting/pass.mts');
        await lightingPass(film, JSON.parse(await readFile(resolve(args[0]), 'utf8')), resolve(output));
        return;
    }
    if (mode === 'camera') {
        if (!args[0]) throw Error('Supply a camera plan');
        const { cameraPass } = await import('./camera/pass.mts');
        const plan = JSON.parse(await readFile(resolve(args[0]), 'utf8'));
        await cameraPass(film, plan, resolve(output));
        return;
    }
    if (mode === 'depth') {
        if (!args[0]) throw Error('Supply a depth plan');
        const {compileDepth} = await import('../src/film/depth');
        const result = compileDepth(film, JSON.parse(await readFile(resolve(args[0]), 'utf8')));
        await mkdir(resolve(output));
        for (const [name, data] of Object.entries({'film.project': result.film, depth: result.plan, coverage: result.report}))
            await writeFile(join(output, name + '.json'), JSON.stringify(data, null, 2), {flag:'wx'});
        const {coverage, gaps, checked} = result.report;
        console.log(JSON.stringify({output, coverage, checked, warnings:gaps.length, firstGap:gaps[0]}));
        return;
    }
    const out = resolve(output);
    try {
        await access(out);
        throw Error('Output directory already exists; choose a new directory');
    }
    catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
            throw e;
    }
    await mkdir(out, { recursive: true });
    await writeFile(join(out, 'film.project.json'), JSON.stringify(film));
    const sound = film.audio && ['render','package','hyperframes'].includes(mode) ? await writeSound(film,out) : undefined;
    if (mode==='hyperframes' && sound) console.warn('HyperFrames controls the picture clock. Add mix.wav on its audio timeline at the same start.');
    if (mode === 'preview') {
        if (!args[0]) throw Error('Expected a preview request file');
        const {previewFrames} = await import('../src/film/preview');
        const batch = JSON.parse(await readFile(resolve(args[0]), 'utf8'));
        const results = [];
        for await (const {bytes,...report} of previewFrames(film,batch)) {
            const file: string = 'preview-'+String(results.length).padStart(3,'0')+'.png';
            await writeFile(join(out,file),bytes);
            results.push({file,...report});
        }
        await writeFile(join(out,'previews.json'),JSON.stringify({sourceSha256:hash(source),batch,results},null,2));
        console.log(JSON.stringify({ok:true,output:out,previews:results.length}));
        return;
    }
    if (mode === 'package') {
        const result = await build({ entryPoints: [join(root, 'web/film.ts')], bundle: true, format: 'iife', platform: 'browser', target: 'es2022', minify: true, write: false, legalComments: 'eof' });
        await writeFile(join(out, 'player.js'), result.outputFiles[0]!.contents);
        let template = await readFile(join(root, 'web/film.html'), 'utf8');
        if (args[0] === '--acting') {
            if (!args[1]) throw Error('Expected an acting sheet');
            const {compilePerformance} = await import('../src/characters/performance');
            const result = compilePerformance(film,JSON.parse(await readFile(resolve(args[1]), 'utf8')));
            if (JSON.stringify(film)!==JSON.stringify(result.film)) throw Error('Compile the acting sheet first');
            template = template.replace('</main>', () => '</main><script id="acting-sheet" type="application/json">'+JSON.stringify(result.sheet).replaceAll('<', '\\u003c')+'</script>');
            await writeFile(join(out,'acting.json'), JSON.stringify(result.sheet));
        }
        if (args[0] === '--sequence') {
            if (!args[1]) throw Error('Expected a sequence file');
            const {resolveSequence} = await import('../src/film/continuity/schema');
            const {sequence} = resolveSequence(film, JSON.parse(await readFile(resolve(args[1]), 'utf8')));
            template = template.replace('</main>', () => '</main><script id="sequence-plan" type="application/json">'+JSON.stringify(sequence).replaceAll('<', '\\u003c')+'</script>');
            await writeFile(join(out,'sequence.json'), JSON.stringify(sequence));
        }
        if (args[0] === '--depth') {
            if (!args[1]) throw Error('Expected a depth plan');
            const {compileDepth} = await import('../src/film/depth');
            const {plan} = compileDepth(film, JSON.parse(await readFile(resolve(args[1]), 'utf8')));
            template = template.replace('</main>', () => '</main><script id="depth-plan" type="application/json">'+JSON.stringify(plan).replaceAll('<', '\\u003c')+'</script>');
        }
        await writeFile(join(out, 'film.html'), template.replace('<script type="module" src="./film.ts"></script>', () => `<script id="film-project" type="application/json">${JSON.stringify(film).replaceAll('<', '\\u003c')}</script><script src="player.js"></script>`));
        console.log(JSON.stringify({ ok: true, html: join(out, 'film.html') }));
        return;
    }
    if (mode === 'hyperframes') {
        // A HyperFrames clip: the adapter bundle plus a paste-ready snippet with the film inlined, so the
        // composition renders without fetching anything.
        const start = args[0] === '--start' ? Number(args[1]) : 0;
        if (!Number.isFinite(start) || start < 0)
            throw Error('--start must be a nonnegative number of seconds');
        const result = await build({ entryPoints: [join(root, 'src/film/hyperframes.ts')], bundle: true, format: 'iife', globalName: 'SVGAgentFilm', platform: 'browser', target: 'es2022', minify: true, write: false, legalComments: 'eof' });
        await writeFile(join(out, 'svg-agent-film.js'), result.outputFiles[0]!.contents);
        const id = `svg-film-${film.id.replace(/[^\w-]/g, '-')}`, duration = count / film.fps;
        const snippet = `<!-- SVG-Agent film "${film.title}": ${duration}s, ${film.width}x${film.height} at ${film.fps} fps.
     Paste inside the root [data-composition-id] element and copy svg-agent-film.js next to index.html.
     HyperFrames seeks it through the hf-seek event; its clip window is data-start/data-duration. -->
<div id="${id}" class="clip" data-start="${start}" data-duration="${duration}" data-track-index="1" style="position:absolute;inset:0"></div>
<script type="application/json" id="${id}-data">${JSON.stringify(film).replaceAll('<', '\\u003c')}</script>
<script src="svg-agent-film.js"></script>
<script>
  SVGAgentFilm.mountHyperFramesFilm(
    document.getElementById("${id}"),
    JSON.parse(document.getElementById("${id}-data").textContent),
    { start: ${start} },
  );
</script>
`;
        await writeFile(join(out, 'snippet.html'), snippet);
        console.log(JSON.stringify({ ok: true, bundle: join(out, 'svg-agent-film.js'), snippet: join(out, 'snippet.html'), clip: { id, start, duration } }));
        return;
    }
    const freshSvg = args.includes('--fresh-svg');
    const verifyAll = args.includes('--verify-all');
    const frameArgs = args.filter(a => a !== '--fresh-svg' && a !== '--verify-all');
    let frames: number[] = [];
    if (mode === 'render')
        frames = Array.from({ length: count }, (_, i) => i);
    else if (frameArgs[0] === '--frames' && frameArgs[1])
        frames = frameArgs[1].split(',').map(Number);
    else {
        let start = 0;
        for (const shot of film.shots) {
            frames.push(start, start + Math.floor(shot.durationFrames / 2), start + shot.durationFrames - 1);
            start += shot.durationFrames;
        }
    }
    if (!frames.length || frames.some(f => !Number.isInteger(f) || f < 0 || f >= count) || new Set(frames).size !== frames.length)
        throw Error('Invalid or duplicate capture frames');
    const stages: {stage:string; ms:number; hostPeakKiB:number}[] = [];
    let stage = 'load', started = performance.now();
    const advance = (next:string) => {
        const now = performance.now();
        stages.push({stage, ms:Math.round(now-started), hostPeakKiB:process.resourceUsage().maxRSS});
        started = now;
        stage = next;
    };
    const manifest: any = { version: 1, sound, id: film.id, sourceSha256: hash(source), width: film.width, height: film.height, fps: film.fps, totalFrames: count, frames: [], diagnostics: [], visualReview: 'pending', node: process.version, renderer:'chromium', stages };
    try {
    // Keep the capture page fixed even when an editor writes into the checkout.
    const server = await createServer({ configFile: join(root, 'web/studio.vite.config.ts'), logLevel: 'silent', server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null } });
    let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
    try {
        await server.listen();
        const address = server.httpServer!.address();
        if (!address || typeof address === 'string')
            throw Error('No capture port');
        // A cropped repaint can change antialiasing after a large seek. Rasterize complete tiles.
        browser = await chromium.launch({ headless: true, args: ['--disable-partial-raster'] });
        manifest.chromium = browser.version();
        const page = await browser.newPage({ viewport: { width: film.width, height: film.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
        const errors: string[] = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(`http://127.0.0.1:${address.port}/film.html`);
        await page.waitForFunction(() => !!(window as any).filmCapture);
        await page.addStyleTag({ content: `body{margin:0}main{padding:0;margin:0;max-width:none}main>*:not(#stage){display:none!important}#stage{width:${film.width}px;height:${film.height}px;aspect-ratio:auto;border:0;box-shadow:none}` });
        // A long drawing reel can exceed Chromium's message size when all of
        // its SVGs travel in one evaluate(). Transfer inert JSON in bounded
        // pieces. Parse and validate once, without exposing media on a URL.
        const payload = JSON.stringify({ ...film, audio: undefined });
        const chunks = await page.evaluateHandle((): string[] => []);
        try {
            const partSize = 2 * 1024 * 1024;
            for (let start = 0; start < payload.length; start += partSize) {
                await chunks.evaluate((parts, part) => { parts.push(part); }, payload.slice(start, start + partSize));
            }
            await chunks.evaluate(parts => (window as any).filmCapture.load(JSON.parse(parts.join(''))));
        } finally {
            await chunks.dispose();
        }
        if (freshSvg) manifest.freshSvg = true;
        if (verifyAll) manifest.verifyAll = true;
        const snapshot = async () => {
            // A reused SVG paint record can round edges differently on a reverse
            // seek. Reattach the same roots in place, preserving pose and order.
            if (freshSvg) await page.evaluate(() => {
                for (const svg of document.querySelectorAll('#stage svg')) {
                    if (svg.parentElement?.closest('svg')) continue;
                    const parent = svg.parentNode!, sibling = svg.nextSibling;
                    svg.remove();
                    parent.insertBefore(svg, sibling);
                }
            });
            return page.locator('#stage').screenshot();
        };
        advance('capture');
        for (const frame of frames) {
            const begin = performance.now();
            const particles = await page.evaluate(async t => {
                const capture = (window as any).filmCapture;
                await capture.seek(t);
                return capture.player.particleStats;
            }, frame / film.fps);
            const bytes = await snapshot();
            const name = `frame-${String(frame).padStart(6, '0')}.png`;
            await writeFile(join(out, name), bytes);
            manifest.frames.push({ frame, file: name, sha256: hash(bytes), captureMs: Math.round(performance.now()-begin), shot: evaluateFilm(film, frame).shotId, particles });
            if (mode === 'render' && frame % 96 === 0)
                process.stderr.write(`Rendered ${frame}/${count}\n`);
        }
        advance('reverse-seeks');
        // Retain the midpoint check and sample up to 12 poses back to front.
        manifest.recheckedFrames = [];
        manifest.deterministic = true;
        const checks = verifyAll ? frames.length : Math.min(12, frames.length);
        const indices = Array.from({length:checks}, (_,i) => Math.round(i*(frames.length-1)/Math.max(1,checks-1)));
        if (checks === 12) indices[6] = Math.floor(frames.length/2);
        for (const i of indices.reverse()) {
            const pose = manifest.frames[i];
            await page.evaluate(t => (window as any).filmCapture.seek(t), pose.frame / film.fps);
            const same = hash(await snapshot()) === pose.sha256;
            manifest.recheckedFrames.push({frame: pose.frame, same});
            if (!same) manifest.deterministic = false;
        }
        if (!manifest.deterministic || errors.length)
            throw Error(`Capture failed: deterministic=${manifest.deterministic}; ${errors.join('; ')}`);
        advance('contact-sheet-and-close');
        if (mode === 'capture') {
            const images = await Promise.all(manifest.frames.map(async (f: any) => ({ frame: f.frame, data: (await readFile(join(out, f.file))).toString('base64') })));
            const sheet = await page.evaluate(async ({ images, width, height, fps }) => { const canvas = document.createElement('canvas'), cw = 400, ch = Math.round(height / width * cw) + 26; canvas.width = cw * 3; canvas.height = ch * Math.ceil(images.length / 3); const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#eee5d5'; ctx.fillRect(0, 0, canvas.width, canvas.height); for (let i = 0; i < images.length; i++) {
                const im = new Image();
                im.src = 'data:image/png;base64,' + images[i].data;
                await im.decode();
                const x = i % 3 * cw, y = Math.floor(i / 3) * ch;
                ctx.drawImage(im, x, y, cw, ch - 26);
                ctx.fillStyle = '#392d26';
                ctx.font = '12px sans-serif';
                ctx.fillText(`${images[i].frame} · ${(images[i].frame / fps).toFixed(2)} s`, x + 8, y + ch - 8);
            } return canvas.toDataURL('image/png').split(',')[1]; }, { images, width: film.width, height: film.height, fps: film.fps });
            await writeFile(join(out, 'frames.png'), Buffer.from(sheet!, 'base64'));
        }
    }
    finally {
        await browser?.close();
        await server.close();
    }
    if (mode === 'render') {
        advance('encode');
        const version = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
        manifest.ffmpeg = version.stdout?.split('\n')[0];
        if (version.error || version.status !== 0) {
            manifest.mp4Complete = false;
            await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
            throw Error('PNG sequence complete; FFmpeg missing, MP4 incomplete');
        }
        const ffargs = ['-v', 'error', '-framerate', String(film.fps), '-i', join(out, 'frame-%06d.png'), ...(sound ? ['-i',join(out,'mix.wav'),'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','256k'] : ['-frames:v',String(count),'-an']), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, `${film.id}.mp4`)];
        manifest.encoderArgs = ffargs;
        const encoded = spawnSync('ffmpeg', ffargs, { encoding: 'utf8' });
        if (encoded.status !== 0)
            throw Error(encoded.stderr || 'Encoding failed');
        manifest.mp4Complete = true;
        advance('verify');
        const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', join(out, `${film.id}.mp4`)], { encoding: 'utf8' });
        if (probe.status !== 0)
            throw Error('ffprobe failed');
        manifest.video = JSON.parse(probe.stdout);
        const stream = manifest.video.streams[0];
        if (sound) {
            const a = manifest.video.streams[1];
            if (a?.codec_name !== 'aac' || Number(a.sample_rate)!==sound.sampleRate || a.channels!==2 ||
                !(Math.abs(Number(a.duration)-count/film.fps) <= 1/film.fps) || Math.abs(Number(a.start_time)) > 1/film.fps)
                throw Error('Encoded soundtrack acceptance failed');
        }
        if (manifest.video.streams.length !== (sound ? 2 : 1) || stream.width !== film.width || stream.height !== film.height || Number(stream.nb_read_frames) !== count || stream.avg_frame_rate !== `${film.fps}/1` || Math.abs(Number(manifest.video.format.duration) - count / film.fps) > .001)
            throw Error('Encoded video acceptance failed');
        const qualityArgs = ['-i', join(out, `${film.id}.mp4`), '-framerate', String(film.fps), '-i', join(out, 'frame-%06d.png'), '-lavfi', '[0:v]format=yuv420p[a];[1:v]format=yuv420p[b];[a][b]psnr', '-f', 'null', '-'];
        const quality = spawnSync('ffmpeg', qualityArgs, { encoding: 'utf8' }), match = quality.stderr.match(/average:([\d.]+|inf)/);
        if (quality.status !== 0 || !match)
            throw Error('Could not compare encoded video with PNG sequence');
        const average = match[1] === 'inf' ? Infinity : Number(match[1]);
        manifest.lossyComparison = { metric: 'PSNR', averageDb: match[1], minimumDb: 35, ok: average >= 35, args: qualityArgs };
        if (average < 35)
            throw Error(`Encoded video PSNR below 35 dB: ${average}`);
    }
    advance('done');
    } catch (error) {
        manifest.failure = {stage, message:String(error)};
        advance('failed');
        await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
        throw error;
    }
    await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(JSON.stringify({ ok: true, output: out, frames: frames.length, deterministic: manifest.deterministic, mp4: manifest.mp4Complete ?? false }));
}
main().catch(e => { console.error(JSON.stringify({ ok: false, error: String(e) })); process.exitCode = 1; });
