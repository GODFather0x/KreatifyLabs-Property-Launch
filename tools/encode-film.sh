#!/usr/bin/env bash
# Encodes one master clip into the scroll-scrubbed film files the site uses.
#   tools/encode-film.sh <master.mp4> <name>      e.g. tools/encode-film.sh ~/approach-4k.mp4 approach
# Every frame is a keyframe so the browser can seek to any scroll position at once.
# Writes public/film/<name>.mp4 (large screens), <name>-s.mp4 (phones) and <name>.webp (still).
# A 1080p or larger master gives a 1080p large-screen file; smaller masters keep their own height.
set -euo pipefail
src="$1"; name="$2"; out="$(dirname "$0")/../public/film"
h=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$src")
big=$(( h >= 1080 ? 1080 : h ))
enc() { ffmpeg -v error -y -i "$src" -an -vf "scale=-2:$1:flags=lanczos,fps=24" -c:v libx264 -preset slow -crf "$2" -g 1 -pix_fmt yuv420p -movflags +faststart "$3"; }
enc "$big" 23 "$out/$name.mp4"
enc 360 25 "$out/$name-s.mp4"
ffmpeg -v error -y -i "$src" -vf "scale=-2:$big:flags=lanczos" -frames:v 1 -q:v 78 "$out/$name.webp"
ls -la "$out/$name"*
