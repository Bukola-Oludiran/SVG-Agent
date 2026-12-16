import { compileTransitions, evaluateTransition, maskPath } from './transitions/plan';
import { audioPlayer } from './audio-player';
import { sampleParticles, type ParticleQuality } from './particles';
import { particleLayer } from './particle-layer';
import { compileMotion } from '../motion/core';
import { svgRenderer } from '../motion/svg-player';
import { sanitizeSvg } from '../motion/svg-import';
import type { Diagnostic, PoseRenderer, Sample } from '../motion/types';
import { evaluateFilm, parseFilm, totalFrames, shotMotion } from './core';
export interface PreviewPose {
    camera: { x:number; y:number; scale:number };
    samples: Sample[];
}
export interface FilmOptions {
    transitions?: unknown;
    transitionMode?: 'effect' | 'cut';
    maxScenes?: 1 | 2;
    /** Prepare short SVG sequences before playback. Retains detached scenes. */
    prepareSvg?: boolean;
    particleQuality?: ParticleQuality;
    respectReducedMotion?: boolean;
    observeVisibility?: boolean;
    onTime?: (seconds: number, shotId: string, particles?: FilmController['particleStats']) => void;
}
export interface FilmController {
    readonly transitionFallback?: boolean;
    readonly mountedScenes: number;
    readonly particleStats?: ReturnType<typeof sampleParticles>['report'];
    readonly time: number;
    readonly diagnostics: Diagnostic[];
    setParticleQuality(quality: ParticleQuality): Promise<void>;
    enableAudio(enabled: boolean): Promise<void>;
    setPlaybackRate(rate: number): void;
    play(): void;
    pause(): void;
    seek(seconds: number, preview?: PreviewPose): Promise<void>;
    revert(): Promise<void>;
    destroy(): void;
}
// Hidden, preloaded shots still participate in document-wide SVG paint lookup.
// Scope definitions per mount so a reverse seek cannot pick up another sky.
let sequence = 0;
function scopeDefinitions(svg: SVGSVGElement, prefix: string) {
    const names = new Map<string, string>();
    for (const def of Array.from(svg.querySelectorAll('defs [id]'))) {
        names.set(def.id, prefix + def.id);
        def.id = prefix + def.id;
    }
    if (!names.size) return;
    for (const node of [svg, ...Array.from(svg.querySelectorAll('*'))])
        for (const attr of Array.from(node.attributes)) {
            const value = attr.value;
            if (
                attr.localName === 'href' &&
                value.startsWith('#') &&
                names.has(value.slice(1))
            )
                attr.value = '#' + names.get(value.slice(1));
            else if (value.includes('url('))
                attr.value = value.replace(
                    /url\(\s*['"]?#([^\s'")]+)['"]?\s*\)/g,
                    (ref, id) =>
                        names.has(id) ? 'url(#' + names.get(id) + ')' : ref,
                );
        }
}
export async function createFilm(container: HTMLElement, input: unknown, options: FilmOptions = {}): Promise<FilmController> {
    const scope = 'film-' + ++sequence + '-';
    const program = options.transitions === undefined ? undefined : compileTransitions(input, options.transitions);
    const film = program?.film ?? parseFilm(input), duration = (program?.length ?? totalFrames(film)) / film.fps;
    const unsupported = program?.windows.filter(w => w.frames && (options.maxScenes === 1 ||
        (w.mask && !CSS.supports('clip-path', 'path(evenodd, "M0 0L1 0L1 1Z")')))) ?? [];
    const fallback = unsupported.length > 0 && options.transitionMode !== 'cut';
    if (fallback && program!.windows.some(w => w.frames && w.fallback !== 'reviewed-cut'))
        throw Error('Effect unsupported. Review a hard cut or request a baked video.');
    const hard = fallback || options.transitionMode === 'cut';
    const viewport = document.createElement('div'), composition = document.createElement('div');
    viewport.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden';
    composition.style.cssText = `position:absolute;width:${film.width}px;height:${film.height}px;transform-origin:0 0;background:${film.background}`;
    viewport.append(composition);
    container.append(viewport);
    let dead = false, time = 0, wanted = false, visible = true, raf = 0, previous: number | undefined, serial = 0, queue = Promise.resolve(), active = -1;
    const sound = film.audio && audioPlayer(film, film.audio, program?.timing);
    let rate = 1, seeking = false;
    const diagnostics: Diagnostic[] = [];
    type Mounted = {
        index: number;
        node: HTMLDivElement;
        plate: HTMLDivElement;
        renderer: PoseRenderer;
        compiled: ReturnType<typeof compileMotion>;
    };
    const cache = new Map<number, Mounted>();
    const prepared = new Map<number, Mounted>();
    // Warm bounded, vector-only reviews off the playback clock. Detach each
    // prepared shot before measuring the next. No WebGL contexts are parked.
    async function prepareDrawings() {
        if (!options.prepareSvg || program || film.shots.length < 2 || film.shots.length > 24) return;
        let size = 0;
        for (const shot of film.shots) {
            const a = film.projects[shot.project]!.asset;
            if (a.kind !== 'svg') return;
            size += a.source.length;
            if (size > 12 * 1024 * 1024) return;
        }
        for (let i = 0; i < film.shots.length; i++) {
            const m = await mount(i);
            m.plate.remove();
            cache.delete(i);
            prepared.set(i, m);
        }
    }
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = () => options.respectReducedMotion !== false && media.matches;
    let quality = options.particleQuality ?? 'final';
    let paint: ReturnType<typeof particleLayer> | undefined;
    let particleStats: FilmController['particleStats'];
    function atmosphere(state: ReturnType<typeof evaluateFilm>, camera: PreviewPose['camera']) {
        const plan = program ? program.layers[state.shotIndex] : film.shots[state.shotIndex]!.particles;
        if (!plan) {
            particleStats = undefined;
            paint?.([]);
            return;
        }
        const result = sampleParticles(plan, film, camera, state.localFrame,
            reduced() ? 'reduced' : quality);
        particleStats = result.report;
        if (result.particles.length) paint ??= particleLayer(composition, film.width, film.height);
        paint?.(result.particles);
        if (program && paint) composition.querySelector<HTMLCanvasElement>(':scope > canvas')!.style.zIndex = '2';
    }
    const fit = () => { const scale = Math.min(container.clientWidth / film.width, container.clientHeight / film.height); composition.style.transform = `translate(${(container.clientWidth - film.width * scale) / 2}px,${(container.clientHeight - film.height * scale) / 2}px) scale(${scale})`; };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(container);
    const remove = (index: number) => { const m = cache.get(index); if (m) {
        if (!prepared.has(index)) m.renderer.destroy();
        m.plate.remove();
        cache.delete(index);
    } };
    async function mount(index: number): Promise<Mounted> {
        const old = cache.get(index);
        if (old)
            return old;
        // Preserve the visible shot while making room for a requested shot.
        for (const key of cache.keys())
            if (cache.size >= 2 && key !== active)
                remove(key);
        const ready = prepared.get(index);
        if (ready) {
            ready.node.style.visibility = 'hidden';
            composition.append(ready.plate);
            cache.set(index, ready);
            return ready;
        }
        const node = document.createElement('div');
        node.style.cssText = `position:absolute;width:${film.width}px;height:${film.height}px;visibility:hidden;transform-origin:0 0`;
        const plate = program ? document.createElement('div') : node;
        if (program) {
            // Each source is flattened onto the opaque film background before
            // source-over compositing. Camera transforms stay inside the plate.
            plate.style.cssText = `position:absolute;inset:0;isolation:isolate;overflow:hidden;visibility:hidden;background:${film.background}`;
            plate.dataset.shot = film.shots[index]!.id;
            plate.append(node);
        }
        composition.append(plate);
        const p = film.projects[film.shots[index]!.project]!;
        let renderer: PoseRenderer;
        try {
            if (p.asset.kind === 'svg') {
                const clean = sanitizeSvg(p.asset.source);
                if (clean.warnings.length)
                    throw Error(clean.warnings.join('; '));
                node.innerHTML = clean.source;
                const svg = node.querySelector('svg')!;
                scopeDefinitions(svg, scope + index + '-');
                svg.style.cssText = 'display:block;width:100%;height:100%';
                renderer = svgRenderer(svg, p.asset, { referenceViewport: { width: film.width, height: film.height } });
            }
            else {
                const { meshRenderer } = await import('../motion/mesh-player');
                renderer = await meshRenderer(node, p.asset);
            }
            if (dead) {
                renderer.destroy();
                throw Error('Film destroyed');
            }
            const mounted = { index, node, plate, renderer, compiled: compileMotion(shotMotion(p.motion, film.shots[index]!, film.fps)) };
            cache.set(index, mounted);
            return mounted;
        }
        catch (e) {
            plate.remove();
            throw e;
        }
    }
    function report(error: unknown) { diagnostics.push({ code: 'film-render', message: String(error) }); }
    function renderBranch(m: Mounted, state: ReturnType<typeof evaluateFilm>, preview?: PreviewPose) {
        const samples = preview ? [...preview.samples] : m.compiled.sample(state.motionTime);
        for (const [target, v] of Object.entries(state.visibility))
            samples.push({ target, property: 'opacity', value: v ? 1 : 0 });
        // Deform curves and apply the sampled SVG group transforms at the same shot time.
        m.renderer.render(samples);
        for (const d of m.renderer.diagnostics)
            if (!diagnostics.some(x => x.code === d.code && x.target === d.target && x.message === d.message))
                diagnostics.push(d);
        const c = preview?.camera ?? state.camera;
        if (!program) atmosphere(state, c);
        m.node.style.transform = `translate(${film.width / 2}px,${film.height / 2}px) scale(${c.scale}) translate(${-c.x}px,${-c.y}px)`;
    }
    async function present(seconds: number, ticket: number, preview?: PreviewPose) {
        if (dead || ticket !== serial)
            return;
        const t = Math.max(0, Math.min(duration, seconds));
        const frame = Math.floor(t * film.fps + 1e-7);
        if (program) {
            if (preview) throw Error('Use a single-shot preview to override a pose');
            const state = evaluateTransition(program, frame, hard);
            const { branches, window, mix, weather } = state;
            for (const key of cache.keys())
                if (!branches.some(b => b.shotIndex === key)) remove(key);
            const layers: Mounted[] = [];
            for (const branch of branches) {
                const m = await mount(branch.shotIndex);
                if (dead || ticket !== serial) return;
                layers.push(m);
            }
            for (const [i, m] of layers.entries()) {
                renderBranch(m, branches[i]!);
                const reveal = i === 1 && !!window?.mask;
                m.plate.style.zIndex = String(i);
                m.plate.style.opacity = String(i && !reveal ? mix : 1);
                m.plate.style.clipPath = reveal && mix > 0 && mix < 1
                    ? `path(evenodd, "${maskPath(window!.mask!, mix, film.width, film.height)}")` : 'none';
                m.plate.style.visibility = i && mix === 0 ? 'hidden' : '';
                m.node.style.visibility = '';
            }
            // One weather pass and one simulation clock, even for a dissolve.
            atmosphere({ ...branches[0]!, shotIndex: weather.index, localFrame: weather.frame }, weather.camera);
            active = branches.at(-1)!.shotIndex;
            time = t;
            options.onTime?.(time, state.owner, particleStats);
            return;
        }
        const state = evaluateFilm(film, frame);
        const m = await mount(state.shotIndex);
        if (dead || ticket !== serial)
            return;
        renderBranch(m, state, preview);
        // The active shot inherits visibility: an explicit 'visible' would escape a hidden host
        // (a HyperFrames clip outside its time window) and show through.
        for (const other of cache.values())
            other.node.style.visibility = other === m ? '' : 'hidden';
        active = state.shotIndex;
        time = t;
        options.onTime?.(time, state.shotId, particleStats);
        for (const key of cache.keys())
            if (key !== active && key !== active + 1)
                remove(key);
    }
    function seek(seconds: number, preview?: PreviewPose): Promise<void> {
        if (dead)
            return Promise.reject(Error('Film destroyed'));
        if (!Number.isFinite(seconds))
            return Promise.reject(Error('Time must be finite'));
        const ticket = ++serial;
        stop();
        seeking = true;
        const task = queue.catch(() => { }).then(() => present(seconds, ticket, preview));
        queue = task;
        void task.then(() => {
            if (ticket === serial) { seeking = false; resume(); }
        }, () => {
            if (ticket === serial) { seeking = false; wanted = false; }
        });
        // Queue bounded preloading. Never let its failure hide a successful current frame.
        void task.then(() => { if (!program && !dead && ticket === serial && active + 1 < film.shots.length) {
            queue = queue.catch(() => { }).then(async () => { if (!dead && ticket === serial)
                await mount(active + 1); }).catch(report);
        } }).catch(() => { });
        return task;
    }
    const stop = () => { sound?.stop(); cancelAnimationFrame(raf); raf = 0; previous = undefined; };
    async function tick(now: number) {
        raf = 0;
        if (dead || seeking || !wanted || !visible || document.hidden || reduced()) {
            stop();
            return;
        }
        const next = Math.min(duration, sound?.time ?? (time + (previous === undefined ? 0 : rate * (now - previous) / 1000)));
        previous = now;
        try {
            const ticket = ++serial;
            const task = queue.catch(() => { }).then(() => present(next, ticket));
            queue = task;
            await task;
            if (ticket !== serial) return;
        }
        catch (e) {
            report(e);
            wanted = false;
        }
        if (!program && !dead && active + 1 < film.shots.length && !cache.has(active + 1)) {
            const preload = active + 1;
            queue = queue.catch(() => { }).then(async () => { if (!dead && active + 1 === preload)
                await mount(preload); }).catch(report);
        }
        if (next >= duration) wanted = false;
        if (!wanted) sound?.stop();
        resume();
    }
    function resume() {
        if (dead || seeking || !wanted || !visible || document.hidden || reduced()) return;
        sound?.start(time, rate);
        if (!raf) raf = requestAnimationFrame(now => void tick(now));
    }
    const visibility = () => { stop(); resume(); };
    const onReduced = () => {
        stop();
        if (reduced()) wanted = false;
        if (particleStats) void seek(time).catch(report);
        resume();
    };
    media.addEventListener('change', onReduced);
    document.addEventListener('visibilitychange', visibility);
    const observer = options.observeVisibility === false ? undefined : new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; visibility(); });
    observer?.observe(container);
    function destroy() {
        if (dead) return;
        dead = true;
        wanted = false;
        ++serial;
        stop();
        sound?.destroy();
        resize.disconnect();
        observer?.disconnect();
        media.removeEventListener('change', onReduced);
        document.removeEventListener('visibilitychange', visibility);
        for (const key of cache.keys()) remove(key);
        for (const m of prepared.values()) m.renderer.destroy();
        prepared.clear();
        viewport.remove();
    }
    try {
        await prepareDrawings();
        await seek(0);
    }
    catch (e) {
        destroy();
        throw e;
    }
    return {
        get mountedScenes() { return cache.size; },
        transitionFallback: fallback,
        async enableAudio(enabled) {
            if (dead) throw Error('Film destroyed');
            if (!sound) return;
            await sound.enable(enabled);
            resume();
        },
        setPlaybackRate(value) {
            if (!Number.isFinite(value) || value < 0.25 || value > 4) throw Error('Playback rate must be 0.25 to 4');
            stop();
            rate = value;
            resume();
        },
        setParticleQuality(next) {
            quality = next;
            return seek(time);
        }, get particleStats() { return particleStats; }, get time() { return time; }, get diagnostics() { return diagnostics; }, play() { if (dead || reduced())
            return; wanted = true; resume(); }, pause() { wanted = false; stop(); }, seek, revert() { wanted = false; stop(); return seek(0); }, destroy };
}
