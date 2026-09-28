import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const exec = promisify(execFile)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

test('real SVG event capture preserves full transforms and rejects invalid probes', { timeout: 60000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'motion-events-test-'))
  try {
    const source = join(dir, 'fixture.svg'), motion = join(dir, 'motion.json'), events = join(dir, 'events.json')
    await writeFile(source, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><g transform="translate(64 64) rotate(90)"><g transform="scale(2 3)"><rect id="moving" width="10" height="10" fill="blue"/></g></g><circle id="anchor" cx="55" cy="68" r="2" fill="red"/></svg>')
    await writeFile(motion, JSON.stringify({version:1,tracks:[{id:'travel',target:'moving',property:'x',keys:[{time:0,value:0},{time:1,value:10}]}]}))
    const spec = {version:1,points:{tip:{target:'moving',local:[2,3]},ground:{target:'anchor',local:[55,68]}},events:[0,0.5,1].map((time,i)=>({id:`event-${i}`,time,pairs:[['tip','ground']],supports:[{point:'ground',referenceTime:0}]}))}
    await writeFile(events, JSON.stringify(spec))
    const run = (eventFile, output) => exec(join(root,'node_modules/.bin/tsx'), [join(root,'scripts/motion-events.mts'),source,motion,eventFile,output,'128'], {cwd:root,timeout:45000})
    await run(events, join(dir,'capture'))
    const report = JSON.parse(await readFile(join(dir,'capture/report.json'),'utf8'))
    assert.equal(report.ok,true)
    assert.equal(report.deterministic,true)
    assert.equal(report.frames.length,3)
    assert.equal(report.determinismChecks.length,6)
    assert.deepEqual(new Set(report.determinismChecks.map(c=>c.pass)),new Set(['backward','repeat']))
    for (const check of report.determinismChecks) assert.ok(check.maxDeltaPx <= 1e-7)
    const near = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`)
    for (const [i, frame] of report.frames.entries()) {
      near(frame.positions.tip.x,55+i*5)
      near(frame.positions.tip.y,68)
      near(frame.pairs[0].gapPx,i*5)
      near(frame.supports[0].driftPx,0)
      assert.ok((await readFile(frame.path)).subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))
    }
    assert.ok((await readFile(report.contactSheet)).length>100)
    for (const [name, mutate, expected] of [
      ['negative-time', s=>{s.events[0].time=-1}, /too_small|greater than|>=0|>= 0/i],
      ['unknown-target', s=>{s.points.tip.target='missing'}, /Unknown, ambiguous, or non-rendered SVG target missing/],
    ]) {
      const bad = structuredClone(spec); mutate(bad)
      const path = join(dir,`${name}.json`); await writeFile(path,JSON.stringify(bad))
      await assert.rejects(run(path,join(dir,name)), error => {
        assert.equal(error.code,1)
        assert.match(error.stderr,expected)
        return true
      })
    }
  } finally { await rm(dir,{recursive:true,force:true}) }
})
