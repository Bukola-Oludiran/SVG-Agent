"""Render the three original Exact Change lines offline with Kokoro v1 int8 and FFmpeg."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

from kokoro_onnx.tokenizer import Tokenizer
import numpy as np
import onnx
import onnxruntime as ort


MODEL = "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb"
BANK = "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"
TAKES = [
    ("route", "am_onyx", 0.99, "Last stop. Yaba!"),
    ("exact", "af_heart", 0.92, "Exact change, please."),
    ("line", "am_onyx", 0.93, "You get smaller one?"),
]


def verify(file, digest):
    with file.open("rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != digest:
            raise ValueError(f"Unsupported Kokoro weights in {file}")


def load_model(file):
    # This named internal output belongs to the pinned int8 graph only.
    graph = onnx.load(file)
    graph.graph.output.append(
        onnx.helper.make_tensor_value_info(
            "/encoder/Gather_output_0", onnx.TensorProto.INT64, [None]
        )
    )
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    options.inter_op_num_threads = 1
    return ort.InferenceSession(
        graph.SerializeToString(), options, providers=["CPUExecutionProvider"]
    )


def render(session, tokenizer, bank, voice, speed, line):
    symbols = tokenizer.phonemize(line, "en-us")
    tokens = tokenizer.tokenize(symbols)
    words = line.split()
    if len(tokens) != len(symbols) or symbols.count(" ") + 1 != len(words):
        raise ValueError("Review the word boundaries in the phoneme string")
    samples, durations = session.run(
        None,
        {
            "tokens": np.array([[0, *tokens, 0]], dtype=np.int64),
            "style": bank[voice][len(tokens)].astype(np.float32).reshape(1, 256),
            "speed": np.array([speed], dtype=np.float32),
        },
    )
    audio = samples.flatten()
    if len(durations) != len(tokens) + 2 or durations.min() < 1:
        raise ValueError("Expected positive durations with leading and trailing pads")
    edges = np.r_[0, durations.cumsum()] * (len(audio) / durations.sum())

    voiced = np.flatnonzero(np.abs(audio) > 0.009)
    if not voiced.size or not np.isfinite(audio).all():
        raise ValueError("Invalid speech output")
    start = max(0, voiced[0] - 750)
    end = min(len(audio), voiced[-1] + 1540)
    audio = audio[start:end].copy()
    audio[:120] *= np.linspace(0, 1, 120)
    audio[-450:] *= np.linspace(1, 0, 450)
    audio *= 0.86 / np.abs(audio).max()

    # Preserve the exact shared boundary between adjacent tokens after trimming.
    seconds = np.clip(np.rint(edges) - start, 0, len(audio)) / 24000
    rows = []
    word = 0
    for i, symbol in enumerate(symbols, 1):
        a, b = map(float, seconds[i : i + 2])
        if b > a:
            rows.append(
                {
                    "start": a,
                    "end": b,
                    "text": words[word] if symbol != " " else "",
                    "phonemes": symbol,
                }
            )
        if symbol == " ":
            word += 1
    return audio, rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("bank", type=Path)
    parser.add_argument("out", type=Path, help="New output folder")
    args = parser.parse_args()
    verify(args.model, MODEL)
    verify(args.bank, BANK)
    session = load_model(args.model)
    tokenizer = Tokenizer()
    args.out.mkdir(parents=True)
    with np.load(args.bank, allow_pickle=False) as bank:
        for name, voice, speed, line in TAKES:
            audio, rows = render(session, tokenizer, bank, voice, speed, line)
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-n",
                    "-f",
                    "f32le",
                    "-ar",
                    "24000",
                    "-ac",
                    "1",
                    "-i",
                    "pipe:0",
                    "-map_metadata",
                    "-1",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    "-fflags",
                    "+bitexact",
                    str(args.out / (name + ".wav")),
                ],
                check=True,
                input=audio.astype("<f4").tobytes(),
            )
            (args.out / (name + ".json")).write_text(
                json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
            )
            print(f"{name}: {voice}, {len(audio) / 24000:.3f}s, {len(rows)} tokens")


if __name__ == "__main__":
    main()
