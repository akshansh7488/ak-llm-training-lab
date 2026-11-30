# Language Model Training Lab

Train a browser-local autoregressive token model from prompt and answer data, score held-out predictions with exact match and ROUGE-L, or compare an external baseline and tuned model. All uploaded data is processed in the browser. The browser model is an interpolated token-count model with prompt-conditioned contexts.

Run `python3 -m http.server 8000 --directory dist` from the repo root and open localhost port 8000. Download the two example CSVs from the app or use your own. Render can deploy the static site using `render.yaml`.

## TinyLlama QLoRA

The separate CUDA workflow uses TinyLlama, four-bit NF4 quantization and PEFT. Use Python 3.11 or 3.12 on a compatible NVIDIA GPU. The initial dependency and model downloads require internet access. The Mac browser app has no external dependency and does not require CUDA.

```sh
python -m pip install -r finetuning/requirements.txt
python finetuning/qlora.py --train train.csv --evaluate heldout.csv
```

Upload the generated `outputs/qlora/predictions.csv` to the external comparison tool. The original adapter and benchmark data are unavailable in this package.

## Offline on macOS

Open Terminal in this folder and run `bash Run-on-Mac.command`. Visit
`http://127.0.0.1:8042` in your browser. Press Ctrl+C in Terminal to stop.
Python 3 is the only requirement for the browser app. Install it before
going offline if it is unavailable on your Mac.
