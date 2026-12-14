# Orbital Post · dialogue takes

These three WAV files contain original dialogue generated locally on 14 December 2026. Mira uses the stock Kokoro preset `af_heart`. Pip uses `am_puck`. No voice sample or cloned voice was used. These takes accompany the SVG-Agent M48 demonstration.

| Take | Speaker | Script | Speed | Samples at 48 kHz | Frames at 24 fps |
| --- | --- | --- | --- | --- | --- |
| short | Mira | It's just a box. | 1.01 | 51,462 | 26 |
| long | Mira | It's just a box. It definitely can't hear us. | 1.01 | 123,232 | 62 |
| reply | Pip | Then why are we whispering? | 0.96 | 55,252 | 28 |

The [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M) identifies the model weights as Apache-2.0. The model and voice bank came from the [Kokoro ONNX v1.0 release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0). Playback uses only the supplied WAV files. The model weights and voice bank are separate downloads.

Each WAV contains mono 16-bit PCM at 48 kHz. The matching JSON array gives the model's predicted token intervals in seconds relative to the trimmed WAV. Each row contains `start`, `end`, the associated word in `text`, and one symbol in `phonemes`. A space token has an empty word. The symbols include stress, vowel length and punctuation. Durations are model estimates. Check the rendered mouth shapes against the audio.

## Rebuild the demo voice files

Use Python 3.12 and FFmpeg. The original run used Python 3.12.4, FFmpeg 9.0.2 and the ONNX Runtime CPU provider. The helper checks both weight hashes before it reads the graph. Its duration output depends on this specific int8 graph.

1. Save the v1.0 int8 model as `model.onnx`.
2. Save its matching v1.0 voice bank as `voices.bin`.
3. From the checkout, install the following packages in a Python 3.12 virtual environment.

```sh
python -m pip install kokoro-onnx==0.4.9 onnx==1.17.0 onnxruntime==1.32.0 numpy==2.2.6 phonemizer-fork==3.3.2 espeakng-loader==0.2.4
```

4. Generate all three takes in a new directory.

```sh
python scripts/dialogue/generate.py model.onnx voices.bin build/voices
```

5. Check the sample counts against the table. Two runs in the original environment produced identical WAV and JSON bytes.
