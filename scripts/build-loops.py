#!/usr/bin/env python3
"""
Build seamless, lightweight ambience loops from the source recordings.

For every looping sound:
  1. decode a window of at most MAX_LOOP_SECONDS (+ crossfade) with ffmpeg,
  2. bake an equal-power crossfade of the tail into the head, so the last
     sample flows straight into the first one (no click, no gap),
  3. re-encode as CBR MP3 (stereo 112 kbps / mono 64 kbps) into
     public/assets/sounds/v2/.

A manifest (src/ref/sounds.manifest.json) records each loop's exact length so
the player can set loopStart/loopEnd and skip any decoder padding.

Music tracks are only re-encoded (not looped); one-shots are copied.

Usage:  python3 scripts/build-loops.py [--src public/assets/sounds]
Requires ffmpeg (with libmp3lame) and numpy.
"""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MAX_LOOP_SECONDS = 180.0
CROSSFADE_SECONDS = 4.0
SKIP_HEAD_SECONDS = 0.5  # avoid fade-ins present at the start of recordings
STEREO_BITRATE = '112k'
MONO_BITRATE = '64k'
MUSIC_BITRATE = '128k'

MUSIC = {'chopin', 'piano'}
ONE_SHOTS = {'bowl'}


def probe(path):
    out = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'stream=channels,sample_rate:format=duration,bit_rate',
        '-of', 'json', str(path),
    ])
    data = json.loads(out)
    stream = data['streams'][0]
    return (
        int(stream['channels']),
        int(stream['sample_rate']),
        float(data['format']['duration']),
        int(data['format'].get('bit_rate', 320000)),
    )


def cap_bitrate(target, source_bps):
    """Never encode above the source bitrate (it only wastes bytes)."""
    target_k = int(target.rstrip('k'))
    source_k = max(32, (source_bps // 1000) // 8 * 8)
    return f'{min(target_k, source_k)}k'


def decode(path, start, duration, channels, rate):
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', f'{start:.3f}', '-t', f'{duration:.3f}',
        '-i', str(path), '-f', 'f32le', '-ac', str(channels), '-ar', str(rate), '-',
    ])
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, channels).copy()


def encode(pcm, path, channels, rate, bitrate):
    proc = subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(channels),
        '-ar', str(rate), '-i', '-', '-c:a', 'libmp3lame', '-b:a', bitrate,
        '-map_metadata', '-1', str(path),
    ], input=np.ascontiguousarray(pcm, dtype=np.float32).tobytes(), check=True)
    return proc


def bake_loop(pcm, rate):
    """Return a PCM block whose end flows seamlessly into its start."""
    x = int(CROSSFADE_SECONDS * rate)
    total = pcm.shape[0]
    loop_len = total - x
    if loop_len <= x * 2:
        raise ValueError('source too short to loop')
    t = np.linspace(0.0, 1.0, x, dtype=np.float32)[:, None]
    fade_in = np.sqrt(t)          # equal-power (uncorrelated ambience)
    fade_out = np.sqrt(1.0 - t)
    out = pcm[:loop_len].copy()
    out[:x] = pcm[:x] * fade_in + pcm[loop_len:loop_len + x] * fade_out
    peak = float(np.max(np.abs(out))) or 1.0
    if peak > 0.99:
        out *= 0.99 / peak
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--src', default=str(ROOT / 'public/assets/sounds'))
    args = parser.parse_args()

    src_dir = Path(args.src)
    out_dir = ROOT / 'public/assets/sounds/v2'
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest = {}

    for path in sorted(src_dir.glob('*.mp3')):
        title = path.stem
        channels, rate, duration, source_bps = probe(path)
        dest = out_dir / f'{title}.mp3'

        if title in ONE_SHOTS:
            shutil.copyfile(path, dest)
            manifest[title] = {'loop': False}
        elif title in MUSIC:
            pcm = decode(path, 0, duration, channels, rate)
            encode(pcm, dest, channels, rate, cap_bitrate(MUSIC_BITRATE, source_bps))
            manifest[title] = {'loop': False}
        else:
            usable = duration - SKIP_HEAD_SECONDS
            window = min(usable, MAX_LOOP_SECONDS + CROSSFADE_SECONDS)
            pcm = decode(path, SKIP_HEAD_SECONDS, window, channels, rate)
            loop = bake_loop(pcm, rate)
            target = STEREO_BITRATE if channels > 1 else MONO_BITRATE
            encode(loop, dest, channels, rate, cap_bitrate(target, source_bps))
            manifest[title] = {
                'loop': True,
                'loopFrames': int(loop.shape[0]),
                'sampleRate': rate,
            }

        size = dest.stat().st_size / 1024
        print(f'{title:<12} {duration:7.1f}s -> {dest.name} {size:7.0f} KB')

    manifest_path = ROOT / 'src/ref/sounds.manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True) + '\n')
    print(f'manifest: {manifest_path.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
