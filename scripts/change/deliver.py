"""Assemble checked shot encodes. Keep subtitles selectable and both audio streams identical."""

from pathlib import Path
import json
import sys
import hashlib
import wave
import subprocess
import shutil

root = Path(sys.argv[1]).resolve()
parts = root / "master"
out = root / "release"
out.mkdir()


def read(p):
    return json.loads(p.read_bytes())


def run(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-n", *map(str, args)], check=True)


def probe(path, *args):
    return json.loads(
        subprocess.check_output(["ffprobe", "-v", "error", *args, "-of", "json", path])
    )


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


film = read(root / "film.json")
base = []
frame = 0
shifts = []
for shot in film["shots"]:
    name = shot["id"]
    count = shot["durationFrames"]
    indices = list(range(frame, frame + count))
    base.append(f"file '{name}.mp4'\nduration {count / 24:.9f}\n")
    for key in [name] + (["edit"] if name == "question" else []):
        rec = read(parts / (key + ".json"))
        if (
            rec["mismatch"]
            or rec["reverse"] != indices[::-1]
            or list(map(int, rec["rows"])) != indices
        ):
            raise ValueError("Capture order or seek drift in " + key)
        if key == "question":
            locked = rec["rows"]
        if key == "edit":
            shifts = [f for f in indices if locked[str(f)] != rec["rows"][str(f)]]
            if not set(range(1277, 1283)) <= set(shifts):
                raise ValueError("Missing reaction change")
    frame += count
if frame != 1440:
    raise ValueError("Unexpected clock")
for name in ["music", "rain", "foley", "dialogue", "mix"]:
    with wave.open(str(root / (name + ".wav")), "rb") as sound:
        if (
            sound.getframerate(),
            sound.getnframes(),
            sound.getnchannels(),
            sound.getsampwidth(),
        ) != (48000, 2880000, 2, 2):
            raise ValueError("Wrong stem " + name)
if digest(root / "mix.wav") != digest(root / "offline/mix.wav"):
    raise ValueError("Player mix drift")
caption = out / "Exact-Change.srt"
shutil.copyfile(root / "captions.srt", caption)
sound = root / "master.m4a"
run("-i", root / "mix.wav", "-c:a", "aac", "-b:a", "256k", sound)


def verify(path, audio):
    streams = probe(path, "-show_streams")["streams"]
    v = streams[0]
    if (
        int(v["nb_frames"]),
        v["width"],
        v["height"],
        v["r_frame_rate"],
        float(v["duration"]),
    ) != (1440, 1920, 1080, "24/1", 60):
        raise ValueError("Video clock mismatch")
    stamps = sorted(
        float(p["pts_time"])
        for p in probe(
            path,
            "-select_streams",
            "v:0",
            "-show_packets",
            "-show_entries",
            "packet=pts_time",
        )["packets"]
    )
    if len(stamps) != 1440 or any(
        abs(t - i / 24) > 0.00001 for i, t in enumerate(stamps)
    ):
        raise ValueError("Presentation timestamp drift")
    if audio:
        if (
            len(streams) != 3
            or streams[2]["codec_name"] != "mov_text"
            or int(streams[1]["sample_rate"]) != 48000
            or streams[1]["channels"] != 2
            or float(streams[1]["duration"]) != 60
        ):
            raise ValueError("Audio or caption mismatch")
        return hashlib.sha256(
            subprocess.check_output(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    path,
                    "-map",
                    "0:a",
                    "-c",
                    "copy",
                    "-f",
                    "adts",
                    "-",
                ]
            )
        ).hexdigest()
    if len(streams) != 1:
        raise ValueError("Silent picture contains additional streams")


hashes = []
for name in ["Exact-Change", "Exact-Change-Retake"]:
    edit = name.endswith("Retake")
    listing = parts / (name + ".txt")
    listing.write_text(
        "".join(base).replace("question.mp4", "edit.mp4" if edit else "question.mp4")
    )
    silent = (root if edit else out) / (name + "-Silent.mp4")
    run(
        "-f",
        "concat",
        "-safe",
        "1",
        "-i",
        listing,
        "-map",
        "0:v",
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        silent,
    )
    verify(silent, False)
    final = out / (name + ".mp4")
    run(
        "-i",
        silent,
        "-i",
        sound,
        "-i",
        caption,
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-map",
        "2:s",
        "-c",
        "copy",
        "-c:s",
        "mov_text",
        "-metadata:s:s:0",
        "language=eng",
        "-disposition:s:0",
        "0",
        "-metadata",
        "title=" + name.replace("-", " "),
        "-movflags",
        "+faststart",
        final,
    )
    hashes.append(verify(final, True))
if hashes[0] != hashes[1]:
    raise ValueError("Changed audio")
run(
    "-i",
    parts / "question.mp4",
    "-i",
    parts / "edit.mp4",
    "-filter_complex",
    "[0:v]scale=960:540[a];[1:v]scale=960:540[b];[a][b]hstack,setpts=2*PTS",
    "-r",
    "24",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "16",
    out / "Exact-Change-Compare.mp4",
)
shutil.copyfile(root / "poster.png", out / "Exact-Change.png")
result = dict(
    frames=frame,
    retakeFrames=192,
    reverseChecks=frame + 192,
    changedQuestionFrames=len(shifts),
    reaction=[1277, 1283],
    aac=hashes[0],
    mix=read(root / "offline/audio-report.json"),
    contacts=read(root / "contacts.json"),
    delivery={file.name: digest(file) for file in sorted(out.iterdir())},
)
(root / "delivery.json").write_text(json.dumps(result, indent=2) + "\n")
print("Verified both cuts, the silent picture, subtitles and identical AAC.")
