#!/usr/bin/env python3
"""
Synthesize the code-generated weather and nature loops (no recording involved).

The synthesis code is copied from the "Diorama Cosy" game
(diorama/tools/make_sounds.py: the *_loop functions, animal
calls, plus their helpers).
Loops are circular by construction: the end flows exactly into the start.
Fixed seed: same output on every run; change SEED for other variants.

Writes public/assets/sounds/v2/synth*.mp3 and adds their loop lengths to
src/ref/sounds.manifest.json. build-loops.py rewrites that manifest
from scratch: run this script again after it.

Usage:  python3 scripts/synth-weather.py
Requires ffmpeg (with libmp3lame) and numpy.
"""
import json
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'public/assets/sounds/v2'
MANIFEST = ROOT / 'src/ref/sounds.manifest.json'
BITRATE = '112k'
LEVEL = 0.42  # output gain, to sit at the same loudness as the recorded loops

SR = 32000
SEED = 7
rng = np.random.default_rng(SEED)
TAU = 2 * np.pi


# --- helpers (unchanged from the game) ---------------------------------------

def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def spectral_noise(n, shape, channels=1):
    """Noise whose spectrum follows shape(f), periodic over n samples (perfect loop)."""
    f = np.fft.rfftfreq(n, 1 / SR)
    out = []
    for _ in range(channels):
        spec = (rng.normal(size=f.size) + 1j * rng.normal(size=f.size)) * shape(f)
        spec[0] = 0
        out.append(np.fft.irfft(spec, n))
    out = np.array(out)
    return out / (np.abs(out).max() + 1e-9)


def band(lo, hi, slope=2.0):
    def shape(f):
        g = np.ones_like(f)
        g *= 1 / (1 + (lo / np.maximum(f, 1)) ** (2 * slope))
        g *= 1 / (1 + (f / hi) ** (2 * slope))
        return g
    return shape


def smooth_lfo(n, cycles_max, depth=1.0):
    """Slow modulation, periodic over n (sines with a whole number of cycles)."""
    x = np.zeros(n)
    t = np.arange(n) / n
    for k in range(1, cycles_max + 1):
        x += rng.normal() / k * np.sin(TAU * k * t + rng.uniform(0, TAU))
    x = (x - x.min()) / (x.max() - x.min() + 1e-9)
    return 1 - depth + depth * x


def filt(sig, shape):
    """Filtrage dans le domaine fréquentiel (sons courts)."""
    n = len(sig)
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(sig) * shape(f), n)


def tone(freq, amp, harmonics=((1, 1.0),), phase0=0.0):
    """Variable-pitch tone: freq (Hz) and amp (envelope) are arrays."""
    ph = TAU * np.cumsum(freq) / SR + phase0
    out = np.zeros_like(freq)
    for k, g in harmonics:
        out += g * np.sin(k * ph)
    return out * amp


def env(n, attack, release, shape=1.0):
    """Enveloppe attaque linéaire / chute en cloche (secondes)."""
    t = np.arange(n) / SR
    dur = n / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    r = np.clip((dur - t) / max(release, 1e-4), 0, 1) ** shape
    return np.sin(a * np.pi / 2) ** 2 * r


def reverb(sig, tail=0.35, wet=0.25, bright=6000):
    """Petite réverbération de sous-bois (convolution avec un bruit qui s'éteint)."""
    n = int(tail * SR)
    ir = rng.normal(size=n) * np.exp(-np.arange(n) / (tail * SR / 5))
    ir = filt(ir, band(200, bright))
    ir /= np.sqrt((ir ** 2).sum())
    m = len(sig) + n
    size = 1 << (m - 1).bit_length()
    wet_sig = np.fft.irfft(np.fft.rfft(sig, size) * np.fft.rfft(ir, size), size)[:m]
    out = np.concatenate([sig, np.zeros(n)]) + wet * wet_sig
    return out


def place(buf, sig, at, gain=1.0):
    """Mix sig into buf at a position, wrapping around the loop end."""
    np.add.at(buf, (np.arange(len(sig)) + at) % len(buf), sig * gain)


def normalize(sig, peak=0.7):
    return sig * (peak / (np.abs(sig).max() + 1e-9))


# --- loops (unchanged from the game) -----------------------------------------

def wind_loop(dur=24.0):
    """Soft wind in the trees: low breath + rustling leaves, in slow gusts."""
    n = int(dur * SR)
    low = spectral_noise(n, lambda f: band(60, 500, 1.5)(f) / np.sqrt(np.maximum(f, 20)), 2)
    leaves = spectral_noise(n, band(1500, 6000, 1.5), 2)
    out = np.zeros((2, n))
    for c in range(2):
        gust = smooth_lfo(n, 5, 0.8)
        rustle = smooth_lfo(n, 14, 0.9) * gust
        out[c] = 0.8 * low[c] * gust + 0.22 * leaves[c] * rustle ** 1.5
    return normalize(out, 0.6)


def rain_loop(dur=20.0):
    """Rain: a wide soft hiss, thousands of small impacts on grass and leaves,
    and a few bigger drops close by."""
    n = int(dur * SR)
    out = np.zeros((2, n))
    hiss = spectral_noise(n, lambda f: band(400, 9000, 1.2)(f) / np.sqrt(np.maximum(f, 200) / 400), 2)
    low = spectral_noise(n, band(80, 600, 1.5), 2)
    for c in range(2):
        swell = 0.75 + 0.25 * smooth_lfo(n, 4, 1.0)
        out[c] = (0.42 * hiss[c] + 0.25 * low[c]) * swell
    for _ in range(int(dur * 260)):          # small impacts (grass, leaves)
        d = rng.uniform(0.004, 0.012)
        t = t_axis(d)
        click = spectral_noise(len(t), band(2500, 9000, 1.0))[0] * np.exp(-t / (d / 4))
        c = int(rng.integers(0, 2))
        place(out[c], click, int(rng.uniform(0, n)), gain=rng.uniform(0.04, 0.16))
    for _ in range(int(dur * 7)):            # big drops close by (a small "plick")
        f0 = rng.uniform(900, 2200)
        d = rng.uniform(0.02, 0.05)
        t = t_axis(d)
        b = tone(f0 * (1 + 0.6 * t / d), np.exp(-t / (d / 4)) * np.clip(t / 0.001, 0, 1))
        c = int(rng.integers(0, 2))
        place(out[c], b, int(rng.uniform(0, n)), gain=rng.uniform(0.05, 0.14))
    return normalize(out, 0.6)


def drop_plink(f0=None, d=None):
    """Une goutte qui tombe dans l'eau : petite bulle qui monte en fréquence, très courte."""
    f0 = f0 or rng.uniform(900, 2600)
    d = d or rng.uniform(0.025, 0.06)
    t = t_axis(d)
    f = f0 * (1 + rng.uniform(0.5, 1.4) * t / d)
    return tone(f, np.exp(-t / (d / 4)) * np.clip(t / 0.0015, 0, 1))


def rain_light_loop(dur=20.0):
    """Pluie fine : un souffle léger et clair, des gouttes bien séparées sur les feuilles et l'herbe.
    Se mêle à rain_loop (l'averse) selon la force de la pluie."""
    n = int(dur * SR)
    out = np.zeros((2, n))
    hiss = spectral_noise(n, lambda f: band(900, 10000, 1.2)(f) / np.sqrt(np.maximum(f, 300) / 900), 2)
    for c in range(2):
        out[c] = 0.16 * hiss[c] * (0.8 + 0.2 * smooth_lfo(n, 3, 1.0))
    for _ in range(int(dur * 70)):           # gouttes sur les feuilles (« tic » clairs)
        d = rng.uniform(0.005, 0.016)
        t = t_axis(d)
        tick = spectral_noise(len(t), band(1800, 8000, 1.0))[0] * np.exp(-t / (d / 4))
        f0 = rng.uniform(2200, 5200)
        tick += 0.4 * np.sin(TAU * f0 * t) * np.exp(-t / (d / 3))
        c = int(rng.integers(0, 2))
        place(out[c], tick, int(rng.uniform(0, n)), gain=rng.uniform(0.05, 0.22))
        place(out[1 - c], tick, int(rng.uniform(0, n)), gain=rng.uniform(0.0, 0.05))
    for _ in range(int(dur * 4)):            # quelques « plic » tout près
        c = int(rng.integers(0, 2))
        place(out[c], drop_plink(), int(rng.uniform(0, n)), gain=rng.uniform(0.06, 0.16))
    return normalize(out, 0.6)


def stream_loop(dur=14.0):
    """Ruisseau : murmure continu, clair et léger, et beaucoup de petites bulles qui chantent."""
    n = int(dur * SR)
    run = spectral_noise(n, band(400, 2600, 1.6), 2)
    out = 0.3 * run * smooth_lfo(n, 18, 0.5)
    low = spectral_noise(n, band(140, 520, 1.5), 2)
    out += 0.3 * low * smooth_lfo(n, 11, 0.7) ** 2
    for c in range(2):
        for _ in range(int(dur * 26)):
            f0 = rng.uniform(380, 1500)
            d = rng.uniform(0.025, 0.08)
            t = t_axis(d)
            f = f0 * (1 + 1.8 * t / d * rng.uniform(0.1, 0.6))
            b = tone(f, np.exp(-t / (d / 3.2)) * np.clip(t / 0.002, 0, 1))
            place(out[c], b, int(rng.uniform(0, n)), gain=rng.uniform(0.04, 0.2))
    return normalize(out, 0.6)


def crickets_loop(dur=16.0):
    """Grillons la nuit : plusieurs chanteurs (chirps de 3-4 impulsions) et un fond de trilles lointaines."""
    n = int(dur * SR)
    out = np.zeros((2, n))
    for v in range(7):
        carrier = rng.uniform(4100, 5200)
        period = dur / int(dur / rng.uniform(0.55, 0.95))   # nombre entier de chirps par boucle
        pulses = int(rng.integers(3, 5))
        pan = rng.uniform(0.15, 0.85)
        gain = rng.uniform(0.25, 1.0)
        pulse_len = rng.uniform(0.012, 0.018)
        gap = rng.uniform(0.012, 0.02)
        tp = t_axis(pulse_len)
        one = np.sin(TAU * carrier * tp) * np.sin(np.pi * tp / pulse_len) ** 2
        one += 0.2 * np.sin(TAU * 2 * carrier * tp) * np.sin(np.pi * tp / pulse_len) ** 2
        start = rng.uniform(0, period)
        k = 0
        while start + k * period < dur:
            if rng.random() < 0.08:   # un silence de temps en temps
                k += 1
                continue
            base = int((start + k * period + rng.normal(0, 0.01)) * SR)
            g = gain * rng.uniform(0.8, 1.0)
            for p in range(pulses):
                at = base + int(p * (pulse_len + gap) * SR)
                place(out[0], one, at, gain=g * (1 - pan))
                place(out[1], one, at, gain=g * pan)
            k += 1
    # trilles lointaines (grillon des arbres), continues et douces
    trill = spectral_noise(n, band(2600, 3200, 4), 2)
    am = 0.5 + 0.5 * np.sin(TAU * (int(dur * 38) / dur) * np.arange(n) / SR)
    out += 0.12 * trill * am * smooth_lfo(n, 4, 0.5)
    return normalize(out, 0.55)


# --- animal calls (unchanged from the game) ----------------------------------

def note(dur, f0, f1, amp=1.0, curve="lin", vib=0.0, vib_rate=40.0, harm=((1, 1.0), (2, 0.12))):
    t = t_axis(dur)
    x = t / dur
    if curve == "up":
        f = f0 + (f1 - f0) * x ** 2
    elif curve == "down":
        f = f0 + (f1 - f0) * (1 - (1 - x) ** 2)
    elif curve == "arch":
        f = f0 + (f1 - f0) * np.sin(np.pi * x)
    else:
        f = f0 + (f1 - f0) * x
    if vib:
        f = f + vib * np.sin(TAU * vib_rate * t)
    return tone(f, env(len(t), min(0.006, dur / 4), dur * 0.4, 1.2) * amp, harm)


def seq(parts):
    """Concatène des notes et des silences (nombres = silence en s)."""
    out = []
    for p in parts:
        out.append(np.zeros(int(p * SR)) if isinstance(p, (int, float)) else p)
    return np.concatenate(out)


def bird_tit():
    a, b = rng.uniform(4800, 5600), rng.uniform(3300, 3900)
    parts = []
    for _ in range(int(rng.integers(3, 6))):
        parts += [note(0.085, a, a - 250, curve="down"), 0.03, note(0.11, b, b - 200), rng.uniform(0.07, 0.12)]
    return seq(parts)


def bird_finch():
    parts = []
    n = int(rng.integers(9, 14))
    for i in range(n):
        x = i / n
        f = 6200 - 2400 * x
        d = 0.045 - 0.015 * x
        parts += [note(d, f + 600, f - 900, curve="down"), 0.018 + 0.02 * (1 - x)]
    parts += [0.03, note(0.09, 3000, 4300, curve="up"), 0.02, note(0.16, 4400, 2600, curve="arch", vib=120, vib_rate=55)]
    return seq(parts)


def bird_blackbird():
    parts = []
    base = rng.uniform(1700, 2300)
    for _ in range(int(rng.integers(4, 7))):
        f0 = base * rng.uniform(0.85, 1.45)
        f1 = f0 * rng.uniform(0.85, 1.2)
        d = rng.uniform(0.11, 0.24)
        parts += [note(d, f0, f1, curve=rng.choice(["arch", "lin", "down"]), vib=f0 * 0.015, vib_rate=7,
                       harm=((1, 1.0), (2, 0.25), (3, 0.06))), rng.uniform(0.03, 0.09)]
    parts += [0.05]
    for _ in range(int(rng.integers(3, 6))):   # petit gazouillis aigu final
        f = rng.uniform(5000, 7000)
        parts += [note(0.03, f, f - 1200, amp=0.4, curve="down"), 0.012]
    return seq(parts)


def bird_robin():
    parts = []
    for _ in range(int(rng.integers(8, 13))):
        f0 = rng.uniform(3500, 7000)
        f1 = f0 * rng.uniform(0.7, 1.35)
        parts += [note(rng.uniform(0.05, 0.12), f0, f1, curve=rng.choice(["up", "down", "arch"]),
                       vib=rng.uniform(80, 260), vib_rate=rng.uniform(25, 50), amp=rng.uniform(0.5, 1.0)),
                  rng.uniform(0.01, 0.05)]
    return seq(parts)


def bird_sparrow():
    parts = []
    for _ in range(int(rng.integers(3, 6))):
        t = t_axis(0.07)
        f = 5200 - 2800 * (t / 0.07) ** 0.7
        c = tone(f, env(len(t), 0.004, 0.03), ((1, 1.0), (2, 0.45), (3, 0.2)))
        c += 0.08 * filt(rng.normal(size=len(t)), band(2500, 6000)) * env(len(t), 0.002, 0.03)
        parts += [c, rng.uniform(0.12, 0.3)]
    return seq(parts)


def bird_dove():
    def hoo(d, f):
        t = t_axis(d)
        s = tone(f * (1 - 0.06 * t / d), env(len(t), d * 0.3, d * 0.5), ((1, 1.0), (2, 0.08)))
        s += 0.05 * filt(rng.normal(size=len(t)), band(f * 0.8, f * 1.4)) * env(len(t), d * 0.3, d * 0.5)
        return s
    f = rng.uniform(480, 560)
    return seq([hoo(0.35, f), 0.08, hoo(0.6, f * 1.08), 0.12, hoo(0.4, f * 0.96)])


def bird_cuckoo():
    f = rng.uniform(640, 700)
    return seq([note(0.22, f, f * 0.98, harm=((1, 1.0), (2, 0.1))), 0.12,
                note(0.3, f * 0.81, f * 0.79, harm=((1, 1.0), (2, 0.1))), 0.5,
                note(0.22, f, f * 0.98, harm=((1, 1.0), (2, 0.1))), 0.12,
                note(0.3, f * 0.81, f * 0.79, harm=((1, 1.0), (2, 0.1)))])


def owl_hoot():
    """Chouette hulotte : « houuu… hou-hou-houuuuu »."""
    def hoo(d, f0, f1, trem=0.0):
        t = t_axis(d)
        f = f0 + (f1 - f0) * t / d
        a = env(len(t), min(0.06, d / 3), d * 0.5)
        if trem:
            a *= 1 - 0.35 * (0.5 + 0.5 * np.sin(TAU * trem * t))
        s = tone(f, a, ((1, 1.0), (2, 0.06)))
        s += 0.06 * filt(rng.normal(size=len(t)), band(f0 * 0.7, f0 * 1.5)) * a
        return s
    f = rng.uniform(430, 490)
    return seq([hoo(0.5, f, f * 0.96), 1.3, hoo(0.1, f * 0.98, f * 0.97), 0.07,
                hoo(0.1, f * 0.98, f * 0.97), 0.05, hoo(0.95, f, f * 0.92, trem=9)])


def owl_kewick():
    """Hulotte femelle : « kiwitt »."""
    t = t_axis(0.3)
    f = 1700 - 500 * (t / 0.3) + 250 * np.sin(np.pi * t / 0.3)
    a = env(len(t), 0.02, 0.15)
    s = tone(f, a, ((1, 1.0), (2, 0.35), (3, 0.12)))
    s += 0.12 * filt(rng.normal(size=len(t)), band(1200, 3500)) * a
    return seq([s, 0.25, s * 0.7])


def kraa(d, f0, rough=0.55):
    """Un « kraa » de corbeau : voix rauque et nasale, la hauteur qui monte puis retombe."""
    t = t_axis(d)
    x = t / d
    f = f0 * (0.92 + 0.22 * np.sin(np.pi * np.clip(x * 1.3, 0, 1)) - 0.12 * x)
    a = env(len(t), 0.012, d * 0.55, 1.3)
    a = a * (1 - rough * (0.5 + 0.5 * np.sin(TAU * rng.uniform(70, 95) * t)))   # le grain rauque
    s = tone(f, a, ((1, 0.7), (2, 1.0), (3, 0.85), (4, 0.6), (5, 0.42), (6, 0.3), (7, 0.18), (9, 0.08)))
    s = filt(s, band(500, 2800, 1.5))
    s += 0.18 * filt(rng.normal(size=len(t)), band(900, 3500)) * a
    return s


def crow_caw():
    """« Kraa… kraa kraa » : deux ou trois croassements, un peu adoucis (corbeau cosy, pas de film d'horreur)."""
    f = rng.uniform(380, 450)
    parts = []
    for i in range(int(rng.integers(2, 4))):
        parts += [kraa(rng.uniform(0.2, 0.3), f * rng.uniform(0.95, 1.05)), rng.uniform(0.12, 0.22)]
    return seq(parts[:-1])


def crow_wings():
    """Battements d'ailes à l'envol : quatre ou cinq « frrt » de plumes, de plus en plus légers."""
    parts = []
    for i in range(int(rng.integers(4, 6))):
        d = rng.uniform(0.07, 0.1)
        n = int(d * SR)
        puff = filt(rng.normal(size=n), band(250, 2400, 1.5)) * env(n, 0.015, d * 0.7, 1.5) * (1.0 - 0.15 * i)
        parts += [puff, rng.uniform(0.04, 0.07)]
    return seq(parts[:-1])


def formants(*peaks):
    """Filtre de voix : une somme de bosses (fréquence, largeur, gain)."""
    def shape(f):
        g = np.zeros_like(f) + 0.02
        for fc, bw, gain in peaks:
            g += gain / (1 + ((f - fc) / bw) ** 2)
        return g
    return shape


def quack(d, f0, nasal=1.0, rough=0.3, drop=0.18, amp=1.0):
    """Un « coin » de cane : voix très nasale (beaucoup d'harmoniques, formants serrés autour de 1 kHz),
    attaque franche, la hauteur qui retombe un peu, et un grain rauque."""
    t = t_axis(d)
    x = t / d
    f = f0 * (1.0 + 0.06 * np.sin(np.pi * np.clip(x * 2.0, 0, 1)) - drop * x)
    a = env(len(t), 0.008, d * 0.55, 1.2) * amp
    a = a * (1 - rough * (0.5 + 0.5 * np.sin(TAU * rng.uniform(55, 75) * t)))
    harm = tuple((k, 1.0 / k ** 0.6) for k in range(1, 16))
    s = tone(f, a, harm)
    s = filt(s, formants((950 * nasal, 220, 1.0), (1700 * nasal, 300, 0.7), (2900, 500, 0.25)))
    s += 0.06 * filt(rng.normal(size=len(t)), band(1200, 3500)) * a
    return s


def duck_quack():
    """Une cane : un « coin ! » franc, parfois doublé."""
    f = rng.uniform(270, 320)
    if rng.uniform() < 0.5:
        return quack(rng.uniform(0.17, 0.22), f)
    return seq([quack(rng.uniform(0.15, 0.19), f), rng.uniform(0.1, 0.16), quack(rng.uniform(0.13, 0.17), f * 0.95, amp=0.8)])


def duck_laugh():
    """Le rire de la cane : « COIN coin coin coin coin », de plus en plus bas, court et doux."""
    f = rng.uniform(285, 325)
    parts = []
    k = int(rng.integers(5, 7))
    for i in range(k):
        x = i / (k - 1)
        parts += [quack(0.19 - 0.08 * x, f * (1.06 - 0.2 * x), amp=1.0 - 0.5 * x, drop=0.12),
                  0.07 + 0.03 * x]
    return seq(parts[:-1])


def duck_drake():
    """Le colvert (mâle) : un « rhaeb » plus bas, plus rauque et plus discret."""
    f = rng.uniform(190, 230)
    parts = [quack(rng.uniform(0.14, 0.18), f, nasal=0.85, rough=0.6, drop=0.1)]
    if rng.uniform() < 0.6:
        parts += [rng.uniform(0.12, 0.2), quack(rng.uniform(0.12, 0.16), f * 0.97, nasal=0.85, rough=0.6, drop=0.1, amp=0.8)]
    return seq(parts)


def duck_chatter():
    """Bavardage tout bas sur l'eau : trois ou quatre petits « coin » rapides."""
    f = rng.uniform(250, 300)
    parts = []
    for i in range(int(rng.integers(3, 5))):
        parts += [quack(rng.uniform(0.07, 0.1), f * rng.uniform(0.94, 1.06), amp=rng.uniform(0.5, 0.8), drop=0.08),
                  rng.uniform(0.06, 0.12)]
    return seq(parts[:-1])


# --- animal loops ------------------------------------------------------------
# The game plays these calls one by one, at random (scripts/ambience.gd: _bird,
# _owl, raven, duck). Here the same draws (spacing, volume, pitch, position) are laid out
# over a long loop.

BIRDS = [bird_tit, bird_tit, bird_finch, bird_finch, bird_blackbird, bird_blackbird,
         bird_robin, bird_robin, bird_sparrow, bird_dove, bird_cuckoo]
OWLS = [owl_hoot, owl_hoot, owl_kewick]
BIRD_ACTIVITY = 0.7  # 0 to 1; in the game: 0.42 by day, 1 at dawn


def place_call(out, call, start, db, pitch, dist):
    """Place a call around the listener: random direction, fainter with distance."""
    at = np.arange(0, len(call) - 1, rng.uniform(1 - pitch, 1 + pitch))
    call = np.interp(at, np.arange(len(call)), call)
    gain = 10 ** (rng.uniform(*db) / 20) * dist[0] / rng.uniform(*dist)
    pan = 0.5 + 0.4 * np.sin(rng.uniform(0, TAU))
    place(out[0], call, int(start * SR), gain=gain * np.cos(pan * np.pi / 2))
    place(out[1], call, int(start * SR), gain=gain * np.sin(pan * np.pi / 2))


def birds_loop(dur=120.0):
    """Birds in the trees around, never the same one twice in a row."""
    out = np.zeros((2, int(dur * SR)))
    t, last = 0.5, -1
    while t < dur:
        if rng.random() < 0.35 + 0.65 * BIRD_ACTIVITY:
            i = int(rng.integers(len(BIRDS)))
            if i == last:
                i = (i + 1) % len(BIRDS)
            last = i
            call = normalize(reverb(normalize(BIRDS[i]()), 0.45, 0.3), 0.7)
            place_call(out, call, t, (-15, -6), 0.06, (7, 16))
        t += (9.0 + (1.1 - 9.0) * BIRD_ACTIVITY) * rng.uniform(0.6, 1.5)
    return normalize(out, 0.6)


def owl_loop(dur=180.0, owls=OWLS):
    """An owl further off in the forest, every 25 to 60 s. The first call comes
    right away, so that starting the player is heard."""
    out = np.zeros((2, int(dur * SR)))
    t = 0.5
    while t < dur - 25:
        call = owls[int(rng.integers(len(owls)))]()
        call = normalize(reverb(normalize(call), 0.9, 0.45, 3000), 0.7)
        place_call(out, call, t, (-13, -8), 0.03, (14, 24))
        t += rng.uniform(25, 60)
    return normalize(out, 0.6)


def hoot_loop():
    """The hooting call alone ("hooo... hoo-hoo-hoooo"), rare in owl_loop."""
    return owl_loop(owls=[owl_hoot])


def crows_loop(dur=120.0):
    """A few crows in a field: in the game each one caws every 25 to 70 s, so
    about four of them here. Now and then one takes off (wing beats)."""
    out = np.zeros((2, int(dur * SR)))
    t = 0.5
    while t < dur - 6:
        call = normalize(reverb(normalize(crow_caw()), 0.5, 0.25), 0.7)
        place_call(out, call, t, (-13, -9), 0.1, (5, 14))
        if rng.random() < 0.25:
            wings = normalize(reverb(normalize(crow_wings()), 0.25, 0.1), 0.6)
            place_call(out, wings, t + len(call) / SR + rng.uniform(0.3, 1.5), (-14, -10), 0.1, (5, 14))
        t += rng.uniform(25, 70) / 4
    return normalize(out, 0.6)


# (call, weight): the game's own odds for females and drakes
DUCK_FEMALE = [(duck_quack, 3), (duck_quack, 3), (duck_laugh, 1.5), (duck_chatter, 2)]
DUCK_MALE = [(duck_drake, 3), (duck_chatter, 1)]


def ducks_loop(dur=120.0):
    """A small group of ducks on a pond, never two at once."""
    out = np.zeros((2, int(dur * SR)))
    t = 0.5
    while t < dur - 3:
        female = rng.random() < 0.5
        calls, weights = zip(*(DUCK_FEMALE if female else DUCK_MALE))
        call = calls[int(rng.choice(len(calls), p=np.array(weights) / sum(weights)))]()
        call = normalize(reverb(normalize(call), 0.35, 0.18), 0.7)
        place_call(out, call, t, (-10, -6) if female else (-12, -8), 0.065, (3, 8))
        t += len(call) / SR + rng.uniform(1.5, 7)
    return normalize(out, 0.6)


# --- output ------------------------------------------------------------------

SOUNDS = {
    'synthWind': wind_loop,
    'synthRain': rain_loop,
    'synthLightRain': rain_light_loop,
    'synthStream': stream_loop,
    'synthCrickets': crickets_loop,
    'synthBirds': birds_loop,
    'synthOwl': owl_loop,
    'synthHoot': hoot_loop,
    'synthCrows': crows_loop,
    'synthDucks': ducks_loop,
}


def encode(path, sig):
    pcm = np.ascontiguousarray(sig.T, dtype=np.float32)
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR),
        '-i', '-', '-c:a', 'libmp3lame', '-b:a', BITRATE, '-map_metadata', '-1', str(path),
    ], input=pcm.tobytes(), check=True)


def main():
    global rng
    manifest = json.loads(MANIFEST.read_text())
    for title, synth in SOUNDS.items():
        rng = np.random.default_rng(SEED)
        sig = synth() * LEVEL
        path = OUT_DIR / f'{title}.mp3'
        encode(path, sig)
        manifest[title] = {'loop': True, 'loopFrames': int(sig.shape[1]), 'sampleRate': SR}
        print(f'{title}  {sig.shape[1] / SR:.1f}s  {path.stat().st_size // 1024} KB')
    MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + '\n')


if __name__ == '__main__':
    main()
