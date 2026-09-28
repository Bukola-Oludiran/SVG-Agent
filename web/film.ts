import { createFilm } from '../src/film/player';
import type { FilmController } from '../src/film/player';
import { parseFilm, totalFrames, evaluateFilm, exportShot } from '../src/film/core';
import type { FilmProject } from '../src/film/core';
const el = (id: string) => document.getElementById(id)!;
const stage = el('stage'), slider = el('seek') as HTMLInputElement;
let player: FilmController | undefined, project: FilmProject | undefined, playing = false, loadSerial = 0;
const showError = (error: unknown) => { el('status').textContent = String(error); };
function download(name: string, data: unknown) { const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function pause() { player?.pause(); playing = false; el('play').textContent = 'Play'; }
async function load(input: unknown) {
    const ticket = ++loadSerial;
    pause();
    player?.destroy();
    player = undefined;
    project = parseFilm(input);
    el('title').textContent = project.title;
    slider.max = String(totalFrames(project) / project.fps);
    slider.step = String(1 / project.fps);
    stage.style.aspectRatio = `${project.width}/${project.height}`;
    const created = await createFilm(stage, project, { onTime(t, shot) { slider.value = String(t); const state = evaluateFilm(project!, t * project!.fps + 1e-7); el('clock').textContent = `${t.toFixed(2)} s · ${shot} +${(state.localFrame / project!.fps).toFixed(2)} s`; if (t >= Number(slider.max))
            pause(); } });
    if (ticket !== loadSerial) {
        created.destroy();
        return;
    }
    player = created;
    const markers = el('markers');
    markers.replaceChildren();
    let start = 0;
    for (const shot of project.shots) {
        const button = document.createElement('button'), time = start / project.fps;
        button.textContent = `${time.toFixed(0)}s · ${shot.id}`;
        button.onclick = () => { pause(); void player?.seek(time).catch(showError); };
        markers.append(button);
        start += shot.durationFrames;
    }
    el('status').textContent = player.diagnostics.length ? player.diagnostics.map(d => d.message).join('; ') : 'Ready · editable shot projects · offline playback';
}
el('play').onclick = () => { if (playing)
    pause();
else if (player) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el('status').textContent = 'Reduced motion enabled. Use the timeline to inspect frames.';
        return;
    }
    playing = true;
    el('play').textContent = 'Pause';
    player.play();
} };
slider.oninput = () => { pause(); void player?.seek(Number(slider.value)).catch(showError); };
el('rest').onclick = () => { pause(); void player?.revert().catch(showError); };
el('open').onchange = async (event) => { try {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file)
        await load(JSON.parse(await file.text()));
}
catch (e) {
    showError(e);
} };
el('save').onclick = () => { if (project)
    download(`${project.id}.film.json`, project); };
el('shot').onclick = () => { if (project && player) {
    const state = evaluateFilm(project, player.time * project.fps + 1e-7);
    download(`${state.shotId}.studio.json`, exportShot(project, state.shotIndex));
} };
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => pause());
window.addEventListener('pagehide', () => player?.destroy());
const api = { load, async seek(seconds: number) { if (!player)
        throw Error('No film loaded'); await player.seek(seconds); if (player.diagnostics.length)
        throw Error(JSON.stringify(player.diagnostics)); }, get player() { return player; }, get project() { return project; } };
(window as unknown as {
    filmCapture: typeof api;
}).filmCapture = api;
const embedded = el('film-project');
if (embedded)
    void load(JSON.parse(embedded.textContent!)).catch(showError);
