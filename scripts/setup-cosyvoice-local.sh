#!/usr/bin/env bash
# Run in a supported Linux/WSL Python 3.10 environment. Installs only in the user's home.
set -euo pipefail
mode="${1:-}"
root="${MANDARIN_COSYVOICE_HOME:-$HOME/.mandarin-lab/cosyvoice}"
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
checkout="$root/CosyVoice"
model="$root/CosyVoice-300M-SFT"
venv="$root/venv"
pin=06becc8476ae40d1cb9afe8143e7311e650a301c
if [[ "$mode" == setup ]]; then
  command -v python3.10 >/dev/null || { echo "Install Python 3.10 with venv support first."; exit 1; }
  command -v git >/dev/null || { echo "Install git first."; exit 1; }
  command -v sox >/dev/null || { echo "Install sox and libsox-dev first."; exit 1; }
  command -v ffmpeg >/dev/null || { echo "Install ffmpeg first."; exit 1; }
  echo "This downloads the public CosyVoice model and Python packages. Allow several GB of disk space."
  read -r -p "Continue local setup? [y/N] " answer
  [[ "$answer" == y || "$answer" == Y ]] || exit 0
  mkdir -p "$root"
  if [[ ! -d "$checkout/.git" ]]; then git clone https://github.com/FunAudioLLM/CosyVoice.git "$checkout"; fi
  if [[ -n "$(git -C "$checkout" status --porcelain)" ]]; then echo "Local CosyVoice checkout has changes; resolve them first."; exit 1; fi
  git -C "$checkout" checkout "$pin"
  git -C "$checkout" submodule update --init --recursive
  python3.10 -m venv "$venv"
  "$venv/bin/python" -m pip install 'setuptools<81' wheel
  printf 'setuptools<81\n' > "$root/build-constraints.txt"
  PIP_BUILD_CONSTRAINT="$root/build-constraints.txt" "$venv/bin/python" -m pip install -r "$checkout/requirements.txt"
  "$venv/bin/python" -m pip install huggingface_hub
  "$venv/bin/python" - "$model" <<'PY'
import sys
from huggingface_hub import snapshot_download
snapshot_download("FunAudioLLM/CosyVoice-300M-SFT",local_dir=sys.argv[1])
PY
  echo "Setup completed. Run bash scripts/setup-cosyvoice-local.sh run to start the local service."
elif [[ "$mode" == run ]]; then
  [[ -x "$venv/bin/python" && -d "$model" && -d "$checkout/.git" ]] || { echo "Run setup first."; exit 1; }
  [[ "$(git -C "$checkout" rev-parse HEAD)" == "$pin" ]] || { echo "CosyVoice checkout does not match the pinned build; run setup first."; exit 1; }
  exec "$venv/bin/python" "$repo/scripts/cosyvoice-local-server.py" "$checkout" "$model"
else
  echo "Usage: bash scripts/setup-cosyvoice-local.sh setup|run";exit 2
fi
