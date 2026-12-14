import { audioSchema, prepareSound } from './audio';
import { particleSchema } from './particles';
import { z } from 'zod';
import { compileMotion, parseProject, sampleKeys } from '../motion/core';
import type { StudioProject, PropertyTrack, MotionSpec } from '../motion/types';
const frame = z.number().finite().int().nonnegative();
const ease = z.enum(['linear', 'hold', 'sine.in', 'sine.out', 'sine.inOut', 'power1.in', 'power1.out', 'power2.in', 'power2.out', 'power2.inOut', 'power3.in', 'power3.out', 'back.out(2)']);
const cameraKey = z.object({ frame, x: z.number().finite(), y: z.number().finite(), scale: z.number().finite().positive(), ease: ease.optional() }).strict();
const cue = z.object({ frame, target: z.string().min(1), visible: z.boolean() }).strict();
const performanceSchema = z.object({
    id: z.string().min(1),
    tracks: z.array(z.string().min(1)).min(1),
    facing: z.enum(['left','right']).optional(),
    gaze: z.string().min(1).optional(),
    grip: z.object({hand:z.string().min(1), prop:z.string().min(1), start:frame, end:frame}).strict().optional(),
    hold: z.object({frame, frames:frame.positive()}).strict().optional()
}).strict();
const shot = z.object({ particles: particleSchema.optional(), performance: performanceSchema.optional(), id: z.string().min(1), project: z.string().min(1), durationFrames: frame.positive(), motionStartFrame: frame.default(0), camera: z.array(cameraKey).min(1), visibility: z.array(cue).default([]), notes: z.string().default('') }).strict();
const schema = z.object({ audio: audioSchema.optional(), version: z.literal(1), id: z.string().min(1), title: z.string(), width: z.number().int().positive().max(8192), height: z.number().int().positive().max(8192), fps: z.number().int().positive().max(120), background: z.string().regex(/^#[\da-fA-F]{6}$/), projects: z.record(z.unknown()), shots: z.array(shot).min(1), notes: z.string().default('') }).strict();
export { shot as filmShotSchema };
export type FilmShot = z.infer<typeof shot>;
export type FilmProject = Omit<z.infer<typeof schema>, 'projects'> & {
    projects: Record<string, StudioProject>;
};
export const totalFrames = (film: FilmProject) => film.shots.reduce((n, s) => n + s.durationFrames, 0);
export function targetIds(project: StudioProject): Set<string> {
    if (project.asset.kind === 'mesh')
        return new Set([...project.asset.parts.flatMap(p => [p.id, ...p.bones.map(b => b.id)]), ...(project.asset.groups ?? []).map(g => g.id)]);
    return new Set([...(project.asset.pathRig?.bones.map(b => b.id) ?? []), ...[...project.asset.source.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map(m => m[1]!)]);
}
export function parseFilm(input: unknown): FilmProject {
    const data = schema.parse(input);
    const projects = Object.fromEntries(Object.entries(data.projects).map(([id, p]) => [id, parseProject(p)]));
    const ids = new Set<string>();
    for (const s of data.shots) {
        if (ids.has(s.id))
            throw Error(`Duplicate shot ID: ${s.id}`);
        ids.add(s.id);
        const p = projects[s.project];
        if (!Object.hasOwn(projects, s.project) || !p)
            throw Error(`Missing project: ${s.project}`);
        const compiled = compileMotion(p.motion), targets = targetIds(p);
        for (const t of compiled.tracks)
            if (!targets.has(t.target))
                throw Error(`Unknown motion target: ${t.target}`);
        for (const preset of p.motion.presets)
            if (!targets.has(preset.target))
                throw Error(`Unknown preset target: ${preset.target}`);
        const action = s.performance;
        if (action) {
            if (new Set(action.tracks).size !== action.tracks.length) throw Error('Duplicate action track in '+s.id);
            const grip=action.grip;
            if (grip && (grip.end<=grip.start || grip.hand===grip.prop || !targets.has(grip.hand) || !targets.has(grip.prop)))
                throw Error('Invalid grip or missing artwork in '+s.id);
            for (const id of action.tracks) {
                const track = p.motion.tracks.find(t=>t.id===id);
                if (!track) throw Error('Missing baked action track '+id);
                if (track.repeat || track.delay || track.timeEase || (track.steps ?? p.motion.steps)) throw Error('Use continuous baked keys for '+id);
            }
            if (grip) {
                const required = p.motion.tracks.filter(t => t.target === grip.prop && ['x','y','rotation'].includes(t.property));
                if (!['x','y'].every(property => required.some(t=>t.property===property)) || required.some(t=>!action.tracks.includes(t.id)))
                    throw Error('Include the prop motion in the action tracks for '+s.id);
            }
            if (action.hold) {
                if (action.hold.frame + action.hold.frames >= s.durationFrames) throw Error('Hold exceeds shot '+s.id);
                compileMotion(shotMotion(p.motion,s,data.fps));
            }
        }
        if (s.camera[0]!.frame !== 0)
            throw Error('Camera needs a frame-zero key');
        s.camera.forEach((k, i) => { if (k.frame >= s.durationFrames || i > 0 && k.frame <= s.camera[i - 1]!.frame)
            throw Error('Camera keys must increase within shot'); });
        const last = new Map<string, number>();
        for (const c of s.visibility) {
            if (!targets.has(c.target) || (p.asset.kind === 'svg' && p.asset.pathRig?.bones.some(b => b.id === c.target)))
                throw Error(`Unknown visibility target: ${c.target}`);
            if (c.frame >= s.durationFrames || c.frame <= (last.get(c.target) ?? -1))
                throw Error('Visibility cues must increase within each target');
            if (!last.has(c.target) && c.frame !== 0)
                throw Error(`Visibility needs frame-zero state: ${c.target}`);
            if (compiled.tracks.some(t => t.target === c.target && t.property === 'opacity'))
                throw Error(`Visibility/opacity conflict: ${c.target}`);
            last.set(c.target, c.frame);
        }
    }
    if (data.audio) prepareSound(data, data.audio);
    return { ...data, projects };
}
export type Camera = {x:number; y:number; scale:number}
export function cameraAt(shot: FilmShot, localFrame:number): Camera {
    const exact = shot.camera[localFrame];
    if (exact?.frame === localFrame) return {x:exact.x, y:exact.y, scale:exact.scale};
    const channel = (name: keyof Camera) => sampleKeys(shot.camera.map(k => ({ time: k.frame, value: k[name], ease: k.ease })), localFrame);
    return { x: channel('x'), y: channel('y'), scale: channel('scale') };
}
/** Unproject the screen edges into y-down composition pixels. */
export function cameraRect(view: Pick<FilmProject, 'width'|'height'>, camera: Camera) {
    const width = view.width / camera.scale, height = view.height / camera.scale;
    return {x: camera.x - width/2, y: camera.y - height/2, width, height};
}
export function evaluateFilm(film: FilmProject, inputFrame: number) {
    if (!Number.isFinite(inputFrame))
        throw Error('Frame must be finite');
    const frame = Math.max(0, Math.min(totalFrames(film) - 1, Math.floor(inputFrame)));
    let start = 0, index = 0;
    while (index < film.shots.length - 1 && frame >= start + film.shots[index]!.durationFrames)
        start += film.shots[index++]!.durationFrames;
    const shot = film.shots[index]!, localFrame = frame - start;
    const visibility: Record<string, boolean> = {};
    for (const c of shot.visibility)
        if (c.frame <= localFrame)
            visibility[c.target] = c.visible;
    return { frame, shotIndex: index, shotId: shot.id, projectId: shot.project, localFrame, motionTime: (localFrame + shot.motionStartFrame) / film.fps, camera: cameraAt(shot, localFrame), visibility };
}
/** Bake an evaluated anchor in y-down composition pixels into upward-positive motion offsets. */
export function bakeAttachment(options: {
    target: string;
    fps: number;
    startFrame: number;
    endFrame: number;
    rest: [
        number,
        number
    ];
    offset: [
        number,
        number
    ];
    anchor: (frame: number) => [
        number,
        number
    ];
}): PropertyTrack[] {
    const { fps, startFrame, endFrame } = options;
    if (!Number.isInteger(fps) || fps <= 0 || !Number.isInteger(startFrame) || startFrame < 0 || !Number.isInteger(endFrame) || endFrame < startFrame)
        throw Error('Invalid attachment interval');
    const keys = Array.from({ length: endFrame - startFrame + 1 }, (_, i) => { const f = startFrame + i, p = options.anchor(f); if (!p.every(Number.isFinite))
        throw Error('Invalid anchor'); return { time: f / fps, x: p[0] + options.offset[0] - options.rest[0], y: options.rest[1] - p[1] - options.offset[1] }; });
    return (['x', 'y'] as const).map(property => ({ id: `${options.target}:attachment:${property}`, target: options.target, property, keys: keys.map(k => ({ time: k.time, value: k[property], ease: 'linear' })) }));
}
/** Export a shot as an ordinary editable Studio project, including discrete visibility. */
export function exportShot(film: FilmProject, index: number): StudioProject {
    const shot = film.shots[index];
    if (!shot)
        throw Error('Unknown shot');
    const project = structuredClone(film.projects[shot.project]!);
    project.motion = shotMotion(project.motion,shot,film.fps);
    project.motion.previewDuration = (shot.motionStartFrame + shot.durationFrames) / film.fps;
    for (const target of new Set(shot.visibility.map(c => c.target)))
        project.motion.tracks.push({ id: `film-visibility:${target}`, target, property: 'opacity', keys: shot.visibility.filter(c => c.target === target).map(c => ({ time: (c.frame + shot.motionStartFrame) / film.fps, value: c.visible ? 1 : 0, ease: 'hold' })) });
    return project;
}

/** Local holds apply only to the selected baked tracks and preserve the shot clock. */
export function shotMotion(motion:MotionSpec, shot:FilmShot, fps:number):MotionSpec {
    const action=shot.performance, hold=action?.hold;
    if (!action || !hold) return motion;
    const frame=shot.motionStartFrame+hold.frame, time=frame/fps;
    const selected = new Set(action.tracks);
    const tracks=motion.tracks.map(t=>{
        if (!selected.has(t.id)) return t;
        const i=t.keys.findIndex(k=>Math.abs(k.time-time)<1e-8);
        if (i<0 || i===t.keys.length-1) throw Error('Choose a frame with a baked key and later motion on '+t.id);
        const key=t.keys[i]!;
        return {...t,keys:[...t.keys.slice(0,i),{...key,ease:'hold'},...t.keys.slice(i).map(k=>({...k,time:(k.time*fps+hold.frames)/fps}))]};
    });
    return {...motion,tracks};
}
