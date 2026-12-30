"""Read film frames from the production SVG Agent player. Seek, measure and render the live SVG."""

from pathlib import Path
from contextlib import contextmanager
import argparse
import hashlib
import io
import json
import math
import shutil
import subprocess
import tempfile
from PIL import Image
from playwright.sync_api import sync_playwright

W = Path(__file__).resolve().parents[2]


def read(p):
    return json.loads(Path(p).read_text())


def write(p, v):
    Path(p).write_text(json.dumps(v, indent=1) + "\n")


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def rms(a, b):
    return math.dist(a, b)


@contextmanager
def browser(scale=1):
    with sync_playwright() as pw:
        actor = pw.chromium.launch(
            headless=True,
            args=[
                "--mute-audio",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
            ],
        )
        try:
            page = actor.new_page(
                viewport={"width": 1920, "height": 1080}, device_scale_factor=scale
            )
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.route("**/*", lambda route: route.abort())
            yield page
            assert not errors, errors[:3]
        finally:
            actor.close()


def load(page, film, marks, player):
    page.goto("about:blank")
    dim = 1920, 1080
    style = "top:0;left:0;"
    page.set_content(
        "<style>*{margin:0;padding:0}html,body{width:100%;height:100%;overflow:hidden;}#stage{position:absolute;"
        + style
        + 'width:%dpx;height:%dpx;}#stage>div>div{background:transparent!important}</style><div id="stage"></div>'
        % dim
    )
    page.add_script_tag(path=str(player))
    ret = page.evaluate(
        """async([text,marks])=>{
   const film=JSON.parse(text),win=document.querySelector("#stage")
   window.ctrl=await SVGAgent.createFilm(win,film,{respectReducedMotion:false,observeVisibility:false})
   const find=id=>document.getElementById(id)
   window.pose=async f=>{
    await ctrl.seek(f/24)
    const v=marks[f]
    const active=[...find('read').children].filter(n=>+getComputedStyle(n).opacity>.5).map(n=>n.id)
    const rec={frame:f,active,errors:ctrl.diagnostics}
    for(const [key,info] of Object.entries(v)){
       if(!Array.isArray(info))continue
       const [id,x,y]=info,el=find(id)
       if(!el)throw Error('Missing landmark '+id)
       const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM())
       rec[key]=[+q.x.toFixed(4),+q.y.toFixed(4)]
    }
    return rec
   }
   window.layer=(who)=>{
     if(who&&!find(who))throw Error('Missing level '+who)
     for(const id of ['sky','city','resonators','veranda','oru','arm','pip','sunlight']){
       const el=find(id)
       if(el)el.style.visibility=(!who||who===id)?'visible':'hidden'
     }
   }
   return ctrl.diagnostics
 }""",
        [Path(film).read_text(), read(marks)],
    )
    if ret:
        raise RuntimeError(ret)


def seek(page, f):
    p = page.evaluate("(i)=>pose(i)", f)
    if p.pop("errors"):
        raise RuntimeError("Film player diagnostics at " + str(f))
    return p


def shot(page, who=None):
    if who is not None:
        page.evaluate("(s)=>layer(s)", who)
    data = page.screenshot(type="png", omit_background=True)
    return Image.open(io.BytesIO(data)).convert("RGBA")


def export(source, project, sound, review=False):
    """Export one full or cast-only take. No networking, editor or scene mutation."""
    film = source / "film.json"
    if not film.exists():
        film = source / "film.project.json"
    rows = read(source / "poses.json")
    marks = read(source / "marks.json")
    applied = read(source / "applied.json")
    if not len(rows) == len(marks) == 105 or [int(p["id"]) for p in applied] != list(
        range(1, len(applied) + 1)
    ):
        raise ValueError("Expected one Home take and an ordered lesson list")
    levels = {"oru": "Oru", "arm": "Glove", "pip": "Pip"}
    if not review:
        levels = {
            "sky": "Dawn",
            "city": "Town",
            "resonators": "Chimes",
            "veranda": "Arcade",
            **levels,
            "sunlight": "Light",
        }
    size = 768 if review else 1920
    spec = dict(
        version=1,
        width=size,
        height=round(size * 9 / 16),
        fps=24,
        frames=len(rows),
        paper=[245, 223, 185, 255],
        columns={name: [] for name in levels.values()},
        lessons=[int(p["id"]) for p in applied],
    )
    if not review:
        spec["defocus"] = {"Town": 3.2}
    project.mkdir()
    folder = project / "inputs"
    folder.mkdir()
    if not sound and (source / "source/Home.wav").is_file():
        sound = source / "source/Home.wav"
    if sound:
        shutil.copyfile(sound, folder / "Home.wav")
        spec["sound"] = "Home"
    unique = {name: {} for name in levels.values()}
    errors = {}
    evidence = []
    # Existing exposures are a production decision, not a test for
    # floating-point equality between two Chromium paint records.
    static = {"sky", "city", "veranda"}
    actors = {"oru", "arm", "pip"}

    def gap(key, a, b):
        value = rms(a, b)
        if not math.isfinite(value) or value > 0.03:
            raise ValueError("Check " + key + " at frame " + str(f))
        errors[key] = max(errors.get(key, 0), value)

    with tempfile.TemporaryDirectory() as tmp, browser(size / 1920) as page:
        player = Path(tmp) / "player.js"
        subprocess.run(
            [
                str(W / "node_modules/.bin/esbuild"),
                "src/film/player.ts",
                "--bundle",
                "--format=iife",
                "--global-name=SVGAgent",
                "--minify",
                "--platform=browser",
                "--target=es2022",
                "--outfile=" + str(player),
            ],
            cwd=W,
            check=True,
        )
        load(page, film, source / "marks.json", player)
        for f, row in enumerate(rows):
            actual = seek(page, f)
            if actual["active"] != [marks[f]["draw"]]:
                raise ValueError("Unexpected face cel")
            dx, dy, k = row["camera"]
            for part in [
                "nose",
                "eye",
                "far",
                "beak",
                "pipEye",
                "wrist",
                "chin",
                "ear",
                "lip",
            ]:
                x, y = row[part]
                gap(
                    part,
                    actual[part],
                    [960 + (x - 960 - dx) * k, 540 + (y - 540 - dy) * k],
                )
            if f >= 24:
                for j in "01":
                    gap("perch", actual["seam" + j], actual["foot" + j])
            if 74 <= f <= 82:
                gap("contact", actual["beak"], actual["nose"])
            held = f > 0 and row["time"] == rows[f - 1]["time"]
            if held and (
                {**row, "f": f - 1} != rows[f - 1]
                or {**actual, "frame": f - 1} != evidence[-1]
            ):
                raise ValueError("A held drawing moved at frame " + str(f))
            evidence.append(actual)
            for key, name in levels.items():
                cells = spec["columns"][name]
                if f and (key in static or (held and key in actors)):
                    cells.append(cells[-1])
                    continue
                img = shot(page, key)
                if img.size != (spec["width"], spec["height"]):
                    raise ValueError("Wrong camera dimensions")
                code = hashlib.sha256(img.tobytes()).hexdigest()
                ids = unique[name]
                if code not in ids:
                    ids[code] = len(ids) + 1
                    file = folder / f"{name}.{ids[code]:04d}.png"
                    with file.open("xb") as target:
                        img.save(target, "PNG", compress_level=5, dpi=(120, 120))
                cells.append(ids[code])
            if f % 15 == 0:
                print("Exposed", f + 1, "of", len(rows), flush=True)
        page.evaluate('()=>layer("")')
        for f in [104, 82, 74, 61, 38, 24, 0]:
            if seek(page, f) != evidence[f]:
                raise RuntimeError("Seek changed at " + str(f))
        report = dict(
            film=sha(film), player=sha(player), poses=evidence, maximum=errors
        )
    write(project / "sheet.json", spec)
    write(project / "player.json", report)
    print("Ready", project / "sheet.json", errors)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Output of home.mts or direct.mts")
    parser.add_argument("project", type=Path, help="New OpenToonz project directory")
    parser.add_argument("--sound", type=Path, help="Optional 105-frame PCM mix")
    parser.add_argument("--review", action="store_true", help="Cast only, 768 by 432")
    args = parser.parse_args()
    export(args.source, args.project, args.sound, args.review)
