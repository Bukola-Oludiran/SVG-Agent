"""Extract only the KIT CC0 body landmarks and action labels. No image access."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from zipfile import ZipFile

POSE = "e0978fb88f94a97ea61826c40e0b4e74f8ec088c5fb0bc8ddade734a2ac3193f"
LABELS = "0624c16ffe733ad57cea43620545801bba91881ec1e6a10b4118aee37c6ce0e0"
TASKS = [("drink", "task_3_k_pouring", 12), ("wipe", "task_4_k_wiping", 13)]


def verify(path, expected):
    sha = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            sha.update(block)
    if sha.hexdigest() != expected:
        raise ValueError(f"Unexpected KIT archive hash for {path}")


def extract(poses, labels, subject, take, task, fps):
    kind, folder, code = task
    base = f"subject_{subject}/{folder}/take_{take}"
    hands = json.loads(labels.read(f"bimacs_rgbd_data_ground_truth/{base}.json"))
    (hand,) = [h for h, row in hands.items() if code in row[1::2]]
    row = hands[hand]
    events = list(zip(row[::2], row[1::2], row[2::2]))
    (k,) = [i for i, (_, label, _) in enumerate(events) if label == code]
    # The last lift before drinking can follow a long stationary hold.
    # Retain a short lead-in from that hold for the avatar's approach.
    if kind == "drink":
        if events[k - 1][1] != 3 or events[k + 1][1] != 4:
            raise ValueError(f"Expected lift, drink and place in {base}")
        first, last = events[k - 1][0], events[k + 1][2]
        start = max(events[k - 2][0], first - round(.5 * fps))
        end = min(events[k + 2][2], last + round(.5 * fps))
    else:
        first, _, last = events[k]
        start, end = events[k - 1][0], events[k + 1][2]

    samples, lengths = [], []
    for frame in range(start, end):
        path = f"bimacs_derived_data/{base}/body_pose/frame_{frame}.json"
        people = json.loads(poses.read(path))
        person = people[0] if len(people) == 1 else {}

        def mark(key):
            p = person.get(hand[0].upper() + key)
            if p is None:
                return None
            return {"point": [p["x"], p["y"]], "confidence": p["confidence"]}

        shoulder, elbow, wrist = map(mark, ["Shoulder", "Elbow", "Wrist"])
        samples.append(dict(time=(frame - start) / fps, shoulder=shoulder, wrist=wrist))
        if all(p and p["confidence"] > .5 for p in [shoulder, elbow, wrist]):
            lengths.append(math.dist(shoulder["point"], elbow["point"]) +
                           math.dist(elbow["point"], wrist["point"]))
    if not lengths:
        raise ValueError(f"No reliable arm scale in {base}")
    span = round(sorted(lengths)[int(len(lengths) * .95)])
    name = f"{kind}-s{subject}-t{take}"
    reference = dict(version=1, id=name, limb="arm.right", hand="grasp",
                     facing="left" if hand == "left_hand" else "right",
                     fps=fps, armSpan=span, samples=samples,
                     source=dict(method="extracted", label=f"KIT CC0 {base} {hand} [{start},{end}) assumed {fps} fps"))
    if kind == "drink":
        reference["prop"] = "drink"
    return dict(kind=kind, subject=subject, take=take, hand=hand, sourceStart=start,
                sourceEnd=end, labels=row, active=dict(start=first-start, end=last-start),
                reference=reference)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("poses", type=Path)
    parser.add_argument("labels", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--fps", type=int, choices=[15, 30], default=30,
                        help="Assumed playback rate. KIT omits per-take rates in these archives.")
    args = parser.parse_args()
    verify(args.poses, POSE)
    verify(args.labels, LABELS)
    with ZipFile(args.poses) as poses, ZipFile(args.labels) as labels:
        clips = [extract(poses, labels, s, t, task, args.fps)
                 for task in TASKS for s in range(1, 7) for t in range(10)]
    with args.output.open("x", encoding="utf8") as out:
        json.dump(clips, out, separators=(",", ":"), allow_nan=False)
    print(f"{len(clips)} clips saved to {args.output}")


if __name__ == "__main__":
    main()
