#!/usr/bin/env bash
# Makes the radio call and writes it, as base64, into src/audio.js (the line that starts "const CALL =").
#   apt-get install -y libttspico-utils ffmpeg
# Voice: SVOX Pico text-to-speech, en-GB (SVOX AG / The Android Open Source Project), Apache License 2.0.
# The band-pass and saturation are done here; the hiss and squelch clicks are made live in audio.js, so the mp3 spends no bits on noise.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# Three phrases made one at a time, so the gaps are a controller's and not the engine's.
cut="silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse"
n=0; for say in "Glide path," "runway two seven," "cleared to land."; do
  pico2wave -l en-GB -w "$tmp/p$n.wav" "<speed level=\"96\"><pitch level=\"84\">$say</pitch></speed>"; ffmpeg -v error -y -i "$tmp/p$n.wav" -af "$cut,apad=pad_dur=$([ $n = 2 ] && echo 0.01 || echo 0.15)" "$tmp/q$n.wav"; n=$((n+1)); done
ffmpeg -v error -y -i "$tmp/q0.wav" -i "$tmp/q1.wav" -i "$tmp/q2.wav" -filter_complex "concat=n=3:v=0:a=1" "$tmp/raw.wav"
# radio band, even out the level, a touch of valve, band again
ffmpeg -v error -y -i "$tmp/raw.wav" -af "highpass=f=350:p=2,highpass=f=350:p=2,equalizer=f=2300:t=q:w=.6:g=14,equalizer=f=550:t=q:w=.8:g=-4,lowpass=f=2900:p=2,lowpass=f=2900:p=2,
acompressor=threshold=.06:ratio=5:attack=4:release=90:makeup=5,volume=2.2,asoftclip=type=tanh:threshold=.8,highpass=f=330:p=2,lowpass=f=2950:p=2,lowpass=f=3000:p=2,volume=-1.5dB" -ar 16000 -ac 1 "$tmp/radio.wav"
# An 8 kHz recording labelled 16 kHz, so it plays back at half speed in audio.js (rate .5). Half as many frames for the same voice, and no MPEG-2.5, which some phones won't decode.
ffmpeg -v error -y -i "$tmp/radio.wav" -af "aresample=8000,asetrate=16000" -ar 16000 -c:a libmp3lame -abr 1 -b:a "${RATE:-10k}" -compression_level 0 -cutoff 5900 -write_xing 0 -id3v2_version 0 -write_id3v1 0 -map_metadata -1 -fflags +bitexact "$tmp/call.mp3"
ls -l "$tmp"/*.wav "$tmp/call.mp3"; ffprobe -v error -show_entries format=duration,bit_rate -of csv=p=0 "$tmp/call.mp3"
[ -n "${KEEP:-}" ] && cp "$tmp"/* "$KEEP"/
js="$here/../../src/audio.js"
[ -f "$js" ] && node -e 'const fs=require("fs"),[,js,mp3]=process.argv,s=fs.readFileSync(js,"utf8"),n=s.replace(/const CALL = .*;/,"const CALL = \x27"+fs.readFileSync(mp3).toString("base64")+"\x27;");if(n===s)console.log("unchanged");fs.writeFileSync(js,n)' "$js" "$tmp/call.mp3"
true
