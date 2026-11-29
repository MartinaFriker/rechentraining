#!/bin/bash
# Generates assets/voice/<key>.wav for every snippet with Piper TTS
# (voice de_DE-thorsten-medium, free to use).
# Needs: tools/.venv with piper-tts, and the voice model in tools/models/.
set -euo pipefail
cd "$(dirname "$0")/.."

MODEL=tools/models/de_DE-thorsten-medium.onnx
PIPER=tools/.venv/bin/piper
OUT=assets/voice

if [ ! -x "$PIPER" ] || [ ! -f "$MODEL" ]; then
  echo "Piper or voice model missing. See README (Regenerating the voice)." >&2
  exit 1
fi

mkdir -p "$OUT"
node tools/list-voice.mjs | while IFS=$'\t' read -r key text; do
  echo "$text" | "$PIPER" --model "$MODEL" --output_file "$OUT/$key.wav" >/dev/null 2>&1
  echo "$key: $text"
done
echo "Done: $(ls "$OUT"/*.wav | wc -l | tr -d ' ') files"
