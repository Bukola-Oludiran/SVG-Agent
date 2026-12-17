"""Build a no-overlap dialogue clock and a shot list from local audio."""
from fractions import Fraction
from pathlib import Path
import argparse
import json
import math
import subprocess
import textwrap


def check(ok, message):
    if not ok:
        raise ValueError(message)


def duration(path):
    check(path.is_file(), f"Missing take {path}")
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file",
        "-select_streams", "a:0", "-show_entries",
        "stream=duration,duration_ts,time_base", "-of", "json", str(path.resolve())
    ])
    streams = json.loads(result)["streams"]
    check(streams, f"No audio in {path}")
    s = streams[0]
    if "duration_ts" in s and "time_base" in s:
        return Fraction(s["duration_ts"]) * Fraction(s["time_base"])
    return Fraction(s["duration"])


def caption_spans(row, end, index):
    """Split one take at authored relative frame offsets. Keep speech on one clock."""
    start = row["at"]
    if "captionParts" not in row:
        return [[start, end, row["text"].strip()]]
    parts = row["captionParts"]
    error = f"Line {index} captionParts"
    check(isinstance(parts, list) and parts, f"{error} must be a nonempty list")
    spans = []
    for part in parts:
        check(isinstance(part, dict), f"{error} needs objects with offset and text")
        offset, text = part.get("offset"), part.get("text")
        check(type(offset) is int, f"{error} needs integer frame offsets")
        frame = start + offset
        check(frame < end and (frame > spans[-1][0] if spans else frame == start),
              f"{error} must start at zero and increase within the take")
        check(isinstance(text, str) and text.strip(), f"{error} has empty text")
        if spans:
            spans[-1][1] = frame
        spans.append([frame, end, " ".join(text.split())])
    check(" ".join(x[2] for x in spans) == " ".join(row["text"].split()),
          f"{error} must preserve spoken text and punctuation")
    return spans


def build(plan, base):
    fps, total = plan["fps"], plan["frames"]
    check(all(type(n) is int and n > 0 for n in (fps, total)), "Use positive integer fps and frames")
    shots, lines = plan["shots"], plan["lines"]
    check(shots and shots[0]["at"] == 0, "First shot must start at zero")
    check(len({r["id"] for r in shots}) == len(shots), "Duplicate shot ID")
    for rows in (shots, lines):
        last = -1
        for r in rows:
            check(type(r["at"]) is int and last < r["at"] < total, f"Invalid frame near {r}")
            last = r["at"]

    def stamp(f):
        sec, ms = divmod(round(f * 1000 / fps), 1000)
        minutes, s = divmod(sec, 60)
        h, m = divmod(minutes, 60)
        return f"{h:02}:{m:02}:{s:02},{ms:03}"

    def tc(f):
        sec, rem = divmod(f, fps)
        return f"{sec//60:02}:{sec%60:02}:{rem:02}"

    events, caps, timeline, gaps, end = [], [], [], [], 0
    for i, row in enumerate(shots):
        t = row["at"]
        until = shots[i+1]["at"] if i+1 < len(shots) else total
        timeline.append(dict(row, until=until, durationFrames=until-t))
        events.append((t, 0, f"## {tc(t)} · {row['id']}\n\n{row['action']}"))
    timed, spans = [], []
    for i, row in enumerate(lines, 1):
        t = row["at"]
        check(t >= end, f"Line {i} overlaps by {end-t} frames")
        check(row["who"].strip() and row["text"].strip(), f"Blank line {i}")
        if t > end:
            gaps.append([end, t])
        length = duration(base / row["file"])
        end = t + math.ceil(length * fps)
        check(end > t, f"Empty take {i}")
        check(end <= total, f"Line {i} exceeds runtime by {end-total} frames")
        timed.append(dict(row, until=end, seconds=float(length)))
        events.append((t, 1, f"**{row['who'].upper()}** · {tc(t)}  \n{row['text']}"))
        spans.extend(caption_spans(row, end, i))
    for number, (start, stop, line) in enumerate(spans, 1):
        words = line
        if len(line) > 40:
            candidates = [j for j, c in enumerate(line) if c == " " and max(j, len(line)-j-1) <= 40]
            if candidates:
                split = min(candidates, key=lambda j: abs(2*j-len(line))-15*(line[j-1] in ".?!,"))
                words = line[:split]+"\n"+line[split+1:]
            else:
                words = textwrap.fill(line, width=40, break_long_words=False)
        caps.append(f"{number}\n{stamp(start)} --> {stamp(stop)}\n{words}\n")
    if end < total:
        gaps.append([end, total])
    header = f"# {plan['title']}\n\n{total/fps:g} seconds · {fps} fps · minutes, seconds, frames"
    script = "\n\n".join([header]+[e[2] for e in sorted(events)])+"\n"
    data = dict(plan, shots=timeline, lines=timed, dialogueGaps=gaps)
    files = {"timeline.json": json.dumps(data, indent=2, ensure_ascii=False)+"\n",
             "dialogue.srt": "\n".join(caps), "screenplay.md": script}
    if any("captionParts" in row for row in lines):
        files["cues.json"] = json.dumps(spans, ensure_ascii=False, indent=2) + "\n"
    return files


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("plan", type=Path)
    ap.add_argument("out", type=Path)
    args = ap.parse_args()
    try:
        data = json.loads(args.plan.read_text(encoding="utf8"))
        files = build(data, args.plan.parent)
        args.out.mkdir(parents=True, exist_ok=False)
        for name, content in files.items():
            (args.out / name).write_text(content, encoding="utf8")
    except (ValueError, KeyError, TypeError, OSError, subprocess.CalledProcessError) as err:
        ap.error(str(err))


if __name__ == "__main__":
    main()
