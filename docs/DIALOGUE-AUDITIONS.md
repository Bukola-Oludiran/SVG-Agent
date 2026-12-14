# M48 dialogue auditions

**Use the timing supplied with a generated take when available.** For a recording without timing, try Rhubarb with the transcript. Check the lip closures against the sound and revise the frame cues. Save the selected WAV and cue sheet. Playback needs neither tool.

## Recorded speech and Rhubarb

Tested on Apple Silicon with [Rhubarb Lip Sync 1.14.0](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0). The macOS release contained an unsigned Intel executable. The audition used a native build of [the upstream source](https://github.com/DanielSWolf/rhubarb-lip-sync/tree/9b9573cd21b253c9ba58739bbd1aa0b50b991bff). All 5,152 files matched the published Git tree after normalizing affected line endings. The build used CMake 3.28.1 and Boost 1.92.0. It excluded the test-only GoogleTest download and omitted the newer CMake policy CMP0167.

Each input was a local, mono, 48 kHz, 16-bit PCM WAV. These are synthetic recordings of the M48 lines. This small test does not measure accuracy on microphones, room noise or overlapping dialogue.

1. Put the exact words in a UTF-8 file named `line.txt`.
2. Run the English recognizer with the transcript.
3. For comparison, run the phonetic recognizer on the same WAV.
4. Import the JSON with the original recording. Check the closures and pauses at the film frame rate.

```sh
rhubarb --threads 2 -r pocketSphinx -d line.txt -f json -o english.json line.wav
rhubarb --threads 2 -r phonetic -f json -o phonetic.json line.wav
```

The [Rhubarb JSON format](https://github.com/DanielSWolf/rhubarb-lip-sync#json-format-json) uses seconds. Its duration is truncated to hundredths. Use the WAV sample count for the end of the take. The [voice importer](../src/film/voice.ts) maps A to seal, B/G to teeth, C/D/H to open, E/F to round and X to rest. Adjacent cues can collapse to the same drawing or frame.

| Kokoro WAV | Length | English with transcript | Phonetic | English seal start | Kokoro token start |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mira, short | 1.072 s | 9 cues, 1.07 s runtime | 8 cues, 0.39 s | 0.40 s | 0.553 s |
| Mira, long | 2.567 s | 18 cues, 1.55 s runtime | 18 cues, 0.39 s | 0.37 s | 0.524 s |
| Pip, reply | 1.151 s | 12 cues, 1.18 s runtime | 15 cues, 0.39 s | 0.61 s | 0.753 s |

The transcript-assisted closures for the B in “box” and P in “whispering” led the corresponding model tokens by about 3–4 frames at 24 fps. A token time is an estimate of speech timing. The lip seal can start before the sound. The phonetic pass added another closure at 0.08 s on “Then”. Check this before approving a take. These runtimes are single local measurements.

## Two directions for the same speaker

The [Qwen3-TTS CustomVoice model table](https://github.com/QwenLM/Qwen3-TTS#released-models-description-and-download) lists instruction-based style control for 1.7B. The audition used the [MLX Community 4-bit snapshot](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit/tree/f35faf19b0cc2160865af64ecf0f22f83d335135). The selected model and tokenizer files totaled 2,312,056,829 bytes. Their hashes matched the published manifest. Inference ran locally on Metal. The voice was the stock Ryan preset. No reference recording or custom speaker training was used.

Both readings say “Then why are we whispering?” The first is a conversational question. In the second, Ryan whispers and spaces out the words. The whispered take lasts **23 more frames** at 24 fps. The extra time changes the listener’s hold and the next cut.

| Direction | Duration | Frames | Rhubarb cues | Editable cues | Generation time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dry | 1.76 s | 43 | 16 | 16 | 5.55 s |
| Whisper | 2.72 s | 66 | 17 | 16 | 2.57 s |

Model loading took another 7.23 s. The first run includes warmup. Do not infer a speed difference between styles. Leave extra free disk space for the Python environment and temporary system memory. The model weights are only part of the storage cost.

### Repeat the audition

Use Python 3.12.4 with `mlx-audio==0.4.6`, `mlx==0.32.0`, `mlx-lm==0.31.3` and `transformers==5.12.1`. Put the verified MLX snapshot in a local directory called `model`, including its `speech_tokenizer` subdirectory. This example uses the [MLX Audio CustomVoice API](https://github.com/Blaizzy/mlx-audio/blob/main/mlx_audio/tts/models/qwen3_tts/README.md). Sampling and hardware can change the resulting waveform. Retain the approved recording.

```python
import os
from pathlib import Path
import wave

os.environ["HF_HUB_OFFLINE"] = "1"
import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

model = load_model(str(Path("model").resolve()))
styles = {
    "dry": "Speak in a calm, dry, matter-of-fact voice. Ask a genuine question.",
    "whisper": "Whisper quietly with curious disbelief, as if trying not to wake someone.",
}
for name, style in styles.items():
    mx.random.seed(48)
    takes = list(model.generate_custom_voice(
        text="Then why are we whispering?", speaker="Ryan",
        language="english", instruct=style, temperature=0.7, max_tokens=80,
    ))
    samples = np.concatenate([np.array(t.audio).reshape(-1) for t in takes])
    with wave.open(name + ".wav", "wb") as out:
        out.setparams((1, 2, int(takes[0].sample_rate), 0, "NONE", "not compressed"))
        out.writeframes((np.clip(samples, -1, 1) * 32767).round().astype("<i2").tobytes())
```

Convert each 24 kHz result before alignment. Use the converted file for both Rhubarb and SVG-Agent.

```sh
ffmpeg -n -i dry.wav -ac 1 -ar 48000 -map_metadata -1 -c:a pcm_s16le -fflags +bitexact dry-48.wav
ffmpeg -n -i whisper.wav -ac 1 -ar 48000 -map_metadata -1 -c:a pcm_s16le -fflags +bitexact whisper-48.wav
```

The six Kokoro recognition passes and both Qwen recognition passes imported successfully. Each take survived a JSON round trip through `parseVoice`. Record the actual speaker, recording source, usage terms and chosen timing with each production take. Keep the audition separate from the approved cast until a performer and direction have been selected.
