import { createFilm, type FilmController } from './player';
// HyperFrames (HeyGen's HTML-to-video framework) adapter. HyperFrames owns the clock: its runtime
// dispatches a window `hf-seek` event with the composition time on every seek, and waits on any
// promise handed to `detail.waitUntil`. We render exactly that film frame, so a film can sit in a
// HyperFrames composition next to its captions, type, audio and transitions.
//
// The listener is registered synchronously, before the film has mounted, so no early seek is lost.
// Each seek waits for the mount and then for the rendered frame.
interface HfSeekDetail {
    time: number;
    waitUntil?: (promise: PromiseLike<unknown>) => void;
}
export interface HyperFramesFilmOptions {
    /** Composition time (seconds) at which film time 0 plays. Earlier times show the first frame. */
    start?: number;
}
export interface HyperFramesFilm {
    /** Resolves once the film has mounted and shown its first frame. */
    readonly ready: Promise<FilmController>;
    destroy(): void;
}
export function mountHyperFramesFilm(container: HTMLElement, film: unknown, options: HyperFramesFilmOptions = {}): HyperFramesFilm {
    const start = options.start ?? 0;
    // The script runs before HyperFrames lays out clips, so an unpositioned container is still 0×0 here.
    if (!container.clientWidth || !container.clientHeight)
        throw Error('The film container has no size yet; give the clip position:absolute;inset:0 (or explicit dimensions)');
    // Explicit seeks drive every frame: no autoplay, no reduced-motion pause, no off-screen pause.
    const ready = createFilm(container, film, { respectReducedMotion: false, observeVisibility: false });
    const filmTime = (time: number) => Math.max(0, time - start);
    const onSeek = (event: Event) => {
        const detail = (event as CustomEvent<HfSeekDetail>).detail;
        if (!detail || !Number.isFinite(detail.time))
            return;
        const rendered = ready.then(c => c.seek(filmTime(detail.time)));
        // waitUntil must be called synchronously inside the listener; HyperFrames captures after it settles.
        detail.waitUntil?.(rendered);
    };
    window.addEventListener('hf-seek', onSeek);
    // A seek dispatched before this script ran is published as the adapter's current time.
    const initial = (window as { __hfThreeTime?: number }).__hfThreeTime;
    if (typeof initial === 'number')
        void ready.then(c => c.seek(filmTime(initial)));
    return {
        ready,
        destroy() {
            window.removeEventListener('hf-seek', onSeek);
            void ready.then(c => c.destroy(), () => { });
        },
    };
}
