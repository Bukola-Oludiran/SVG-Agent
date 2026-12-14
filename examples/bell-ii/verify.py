"""Verify the six-shot export. Human decisions are recorded separately."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(project, checks, movie):
    read = lambda path: json.loads(path.read_bytes())
    film, scan, manifest = (
        read(project),
        read(checks / "checks.json"),
        read(movie / "manifest.json"),
    )
    digest = sha(project)
    require(
        digest == scan["filmSha256"] == manifest["sourceSha256"],
        "Stale project or report",
    )
    require(
        (film["width"], film["height"], film["fps"]) == (1920, 1080, 24),
        "Unexpected format",
    )
    require(
        scan["passed"] and scan["anchors"] == 46 and scan["observations"] == 66240,
        "Incomplete anchors",
    )
    require(len(film["shots"]) == len(scan["shots"]) == 6, "Shot count")
    require(
        manifest["mp4Complete"]
        and manifest["deterministic"]
        and not manifest["diagnostics"],
        "Renderer failure",
    )
    require(
        len(manifest["frames"]) == 1440 and manifest["totalFrames"] == 1440,
        "Missing frames",
    )
    repeat = manifest["recheckedFrames"]
    require(
        len({r["frame"] for r in repeat if r["same"]}) == len(repeat) == 12,
        "Repeat seeks",
    )
    sound = manifest["sound"]
    require(
        sound["clipped"] == 0
        and sound["samples"] == 2880000
        and sound["sampleRate"] == 48000
        and 0 < sound["peak"] < 1,
        "Audio level or duration",
    )
    require(
        len(sound["cues"]) == 13 and len(sound["clips"]) == 3, "Unexpected cue sheet"
    )
    quality = manifest["lossyComparison"]
    require(quality["ok"] and float(quality["averageDb"]) >= 35, "Video quality")
    start = 0
    for shot, row in zip(film["shots"], scan["shots"]):
        require(
            shot["id"] == row["id"]
            and row["first"] == start
            and row["frames"] == shot["durationFrames"],
            "Wrong shot",
        )
        require(
            row["findings"] == 0 and row["worst"]["maxGapPx"] <= 0.25, "Contact failure"
        )
        for i in range(start, start + row["frames"]):
            f = manifest["frames"][i]
            require(
                f["frame"] == i
                and f["shot"] == shot["id"]
                and sha(movie / f"frame-{i:06d}.png") == f["sha256"],
                f"Bad source frame {i}",
            )
        start += row["frames"]
    require(start == 1440, "Incomplete sequence")
    video = movie / "bell-ii.mp4"
    probe = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-count_frames",
            "-show_streams",
            "-of",
            "json",
            str(video),
        ]
    )
    v, a = json.loads(probe)["streams"]
    require(
        (
            v["codec_name"],
            v["width"],
            v["height"],
            int(v["nb_read_frames"]),
            v["avg_frame_rate"],
        )
        == ("h264", 1920, 1080, 1440, "24/1"),
        "Video stream",
    )
    require(
        (a["codec_name"], a["channels"], int(a["sample_rate"])) == ("aac", 2, 48000),
        "Audio stream",
    )
    require(
        all(
            abs(float(s["duration"]) - 60) <= 1 / 24
            and abs(float(s["start_time"])) <= 1 / 24
            for s in (v, a)
        ),
        "Stream sync",
    )
    subprocess.run(
        ["ffmpeg", "-v", "error", "-xerror", "-i", str(video), "-f", "null", "-"],
        check=True,
    )
    return dict(
        project=digest,
        video=sha(video),
        frames=start,
        repeatSeeks=len(repeat),
        psnrDb=float(quality["averageDb"]),
        audio=sound,
        checks=scan,
        release="pending",
    )


if __name__ == "__main__":
    print(json.dumps(verify(*map(Path, sys.argv[1:])), indent=2))
