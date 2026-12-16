import { storyboardStudio } from './storyboard';
import { transitionStudio } from './transitions';
import { actingControls } from './acting';
import { continuityControls } from './continuity';
import { soundControls } from './sound';
import { depthControls } from './depth';
import { continuityReport,holdAction,portableFilm } from '../src/film/revisions';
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
const quality = el('particle-quality') as HTMLSelectElement;
quality.onchange = () => {
    const value = quality.value;
    if (value === 'final' || value === 'preview' || value === 'reduced')
        void player?.setParticleQuality(value).catch(showError);
};
const history:FilmProject[]=[];
const shotSelect=el('timing-shot') as HTMLSelectElement;
const startInput=el('timing-start') as HTMLInputElement;
const durationInput=el('timing-duration') as HTMLInputElement;
function updateTiming() {
    const shot=project?.shots.find(s=>s.id===shotSelect.value);
    const hold=shot?.performance?.hold;
    startInput.value=String(hold?.frame??0);
    durationInput.value=String(hold?.frames??0);
    for(const input of [startInput,durationInput])input.disabled=!shot?.performance;
    (el('apply-hold') as HTMLButtonElement).disabled=!shot?.performance;
    (el('undo-hold') as HTMLButtonElement).disabled=!history.length;
    el('timing-note').textContent=shot?.performance?shot.performance.id+' · '+shot.performance.tracks.length+' linked tracks · frames 0–'+(shot.durationFrames-1):'No performance is declared for this shot.';
}
shotSelect.onchange=updateTiming;
function showCuts(film:FilmProject,selected?:string){
    const report=continuityReport(film);
    el('direction').hidden=false;
    shotSelect.replaceChildren(...film.shots.map(s=>new Option(s.id,s.id)));
    if(selected)shotSelect.value=selected;
    updateTiming();
    el('cut-list').replaceChildren(...report.cuts.map(c=>{
        const item=document.createElement('li');
        item.textContent=c.outgoing.shot+' → '+c.incoming.shot+' · frames '+c.outgoing.frame+' / '+c.incoming.frame+' · '+(c.review.join(', ')||'No declared state changes flagged');
        return item;
    }));
}
const sound = soundControls(() => player, pause, async film => {
    const time = player?.time ?? 0;
    await load(film, undefined, false, false, true);
    await player?.seek(time);
}, showError);
const depth = depthControls(() => project, async film => {
    const time = player?.time ?? 0;
    await load(film, undefined, true);
    await player?.seek(time);
}, download);
const sequences = continuityControls(() => project, async (film, frame) => {
    await load(film, undefined, false, true);
    await player?.seek(frame / film.fps);
}, download, pause, (film): void => acting.verifyCut(film));
const acting = actingControls(() => project, sequences.current, async (film, frame) => {
    await load(film, undefined, false, false, false, true);
    await player?.seek(frame / film.fps);
}, download, pause);
function mountPlayer(project: FilmProject) {
    return createFilm(stage, project, { prepareSvg: true, onTime(t, shot, stats) {
        const badge = el('particles');
        el('atmosphere').hidden = !stats;
        quality.disabled = matchMedia('(prefers-reduced-motion: reduce)').matches;
        badge.textContent = stats ? [stats.visible + ' visible', stats.limit + '/' + stats.requested + ' particle slots', ...stats.reasons.map(reason => ({
            'active-cap': 'budget reached', 'preview-density': 'preview density',
            'reduced-motion': quality.disabled ? 'reduced motion' : 'turned off',
        }[reason] ?? reason))].join(' · ') : '';
        slider.value = String(t); const state = evaluateFilm(project!, t * project!.fps + 1e-7); el('clock').textContent = `${t.toFixed(2)} s · ${shot} +${(state.localFrame / project!.fps).toFixed(2)} s`; if (t >= Number(slider.max))
            pause(); } });
}
let savedPlan: unknown;
el('transitions').onclick = () => void editorDialog();
const boardOpen = el('board-open') as HTMLInputElement;
boardOpen.onchange = async () => {
    const file = boardOpen.files?.[0];
    boardOpen.value = '';
    if (!file) return;
    if (!project || !player) return showError('Open the source film first');
    try { await editorDialog(JSON.parse(await file.text())); }
    catch (e) { showError(e); }
};
async function editorDialog(board?:unknown) {
    if (!player || !project) return;
    if (board === undefined && project.shots.length < 2) return showError('Transitions need two shots');
    const film = project, time = player.time;
    pause();
    player.destroy();
    player = undefined;
    const dialog = document.createElement('dialog'), host = document.createElement('div'), close = document.createElement('button');
    dialog.style.cssText = 'width:96vw;background:#101923;color:white;border:1px solid #405160;border-radius:12px';
    close.textContent = 'Return to film';
    close.onclick = () => dialog.close();
    dialog.append(close, host);
    document.body.append(dialog);
    dialog.showModal();
    let editor: {destroy(): void} | undefined;
    dialog.onclose = () => {
        if (editor && 'plan' in editor) savedPlan = editor.plan;
        editor?.destroy();
        dialog.remove();
        if (project !== film) return;
        void mountPlayer(film).then(async current => {
            if (project !== film) return current.destroy();
            player = current;
            sound.show(film);
            await current.setParticleQuality(quality.value as Parameters<FilmController['setParticleQuality']>[0]);
            await current.seek(time);
        }).catch(showError);
    };
    try {
        editor = board === undefined ? transitionStudio(host,film,savedPlan) : await storyboardStudio(host,film,board);
        if (!dialog.open) editor.destroy();
    } catch (error) {
        dialog.close();
        showError(error);
    }
}
async function load(input: unknown,selected?:string,projecting=false,continuity=false,remixing=false,performing=false) {
    const next=parseFilm(input);
    if (!projecting) depth.reset();
    if(!selected)history.length=0;
    const ticket = ++loadSerial;
    pause();
    player?.destroy();
    player = undefined;
    savedPlan = undefined;
    project = next;
    el('title').textContent = project.title;
    slider.max = String(totalFrames(project) / project.fps);
    slider.step = String(1 / project.fps);
    stage.style.aspectRatio = `${project.width}/${project.height}`;
    quality.value = 'final';
    const created = await mountPlayer(project);
    if (ticket !== loadSerial) {
        created.destroy();
        return;
    }
    player = created;
    sound.show(project);
    if (!continuity) sequences.reset(project, !!selected || projecting || remixing || performing);
    if (!performing) acting.reset(continuity || remixing);
    const hasParticles = project.shots.some(s => s.particles);
    const omitted = [hasParticles && 'particles', project.audio && 'audio'].filter(Boolean).join(' or ');
    const suffix = omitted ? ' without ' + omitted : '';
    el('portable').textContent = 'Download compatible film' + suffix;
    el('shot').textContent = 'Download current shot' + suffix;
    showCuts(project,selected);
    const markers = el('markers');
    markers.replaceChildren();
    let start = 0;
    for (const shot of project.shots) {
        const button = document.createElement('button'), time = start / project.fps;
        button.textContent = `${time.toFixed(0)}s · ${shot.id}`;
        button.onclick = () => { pause(); sequences.select(shot.id); void player?.seek(time).catch(showError); };
        markers.append(button);
        start += shot.durationFrames;
    }
    el('status').textContent = player.diagnostics.length ? player.diagnostics.map(d => d.message).join('; ') : 'Ready · editable shot projects · offline playback';
}
async function revise(undo:boolean){
    if(!project||!player)return;
    try {
        const id=shotSelect.value;
        const candidate=undo?history.at(-1):holdAction(project,id,startInput.valueAsNumber,durationInput.valueAsNumber);
        if(!candidate)return;
        if(undo)history.pop();
        else {history.push(project);if(history.length>12)history.shift();}
        const index=candidate.shots.findIndex(s=>s.id===id);
        const shot=candidate.shots[index]!;
        const start=candidate.shots.slice(0,index).reduce((n,s)=>n+s.durationFrames,0);
        const frame=start+(shot.performance?.hold?.frame??0);
        await load(candidate,id);
        await player?.seek(frame/candidate.fps);
        el('status').textContent=undo?'Previous timing restored':'Applied timing to '+id;
    } catch(e){showError(e);}
}
el('apply-hold').onclick=()=>void revise(false);
el('undo-hold').onclick=()=>void revise(true);
el('save-cuts').onclick=()=>{if(project)download(project.id+'.continuity.json',continuityReport(project));};
el('portable').onclick=()=>{if(project)download(project.id+'.portable.film.json',portableFilm(project));};
el('play').onclick = () => { if (playing)
    pause();
else if (player) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el('status').textContent = 'Reduced motion enabled. Use the timeline to inspect frames.';
        return;
    }
    playing = true;
    el('play').textContent = 'Pause';
    if (project?.audio) {
        const active = player;
        const restart = active.time >= Number(slider.max) ? active.seek(0) : Promise.resolve();
        void Promise.all([sound.unlock(), restart]).then(() => {
            if (playing && active === player) active.play();
        }).catch(showError);
    } else player.play();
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
    void load(JSON.parse(embedded.textContent!)).then(async () => {
        const plan = document.getElementById('depth-plan');
        if (plan) {
            await depth.apply(JSON.parse(plan.textContent!));
            (el('planes') as HTMLDetailsElement).open = true;
        }
        const sequence = document.getElementById('sequence-plan');
        if (sequence) sequences.open(JSON.parse(sequence.textContent!));
        const beats = document.getElementById('acting-sheet');
        if (beats) acting.open(JSON.parse(beats.textContent!), true);
    }).catch(showError);
