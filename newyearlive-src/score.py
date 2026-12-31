"""Midnight: the whole soundtrack, synthesised from nothing.

No samples and no recordings. Every bell, drum, string and voice is built here
with numpy, except the crowd's countdown, which is espeak-ng layered 44 times.

    pip install numpy scipy && apt-get install espeak-ng ffmpeg
    python3 score.py ../newyearlive/assets/score.mp3

Time is measured from midnight: T = 0 is the first stroke of twelve.
The music runs at 100 bpm in E major, because Big Ben strikes an E.
The Westminster Quarters (1793) and Auld Lang Syne (1788) are public domain.
"""
import sys, os, subprocess, tempfile, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
T0, T1 = -34.0, 178.0
N = int((T1 - T0) * SR)
BEAT, BAR = 0.6, 2.4
rng = np.random.default_rng(2027)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def bus(): return np.zeros((2, N), np.float32)

def put(b, x, t, g=1.0, pan=0.0):
    """Mix mono or stereo x into bus b at time t."""
    i = int(round((t - T0) * SR))
    if i < 0: x = x[..., -i:]; i = 0
    n = min(x.shape[-1], N - i)
    if n <= 0: return
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4
        b[0, i:i+n] += (x[:n] * g * np.cos(a) * 1.414).astype(np.float32)
        b[1, i:i+n] += (x[:n] * g * np.sin(a) * 1.414).astype(np.float32)
    else:
        b[:, i:i+n] += (x[:, :n] * g).astype(np.float32)

def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x)

def adsr(n, a, d, s, r):
    t = np.arange(n) / SR
    L = n / SR
    e = np.minimum(1, t / max(a, 1e-4))
    e *= np.where(t > a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)), 1)
    e *= np.clip((L - t) / max(r, 1e-4), 0, 1) ** 1.5
    return e

_tab = {}
def sawtab(f):
    k = max(1, int(0.42 * SR / f))
    k = min(k, 400)
    if k not in _tab:
        x = np.arange(4097) / 4096
        h = np.arange(1, k + 1)
        s = np.zeros(4097)
        for i in h: s += np.sin(2 * np.pi * i * x) / i * np.cos(np.pi / 2 * i / (k + 1)) ** 0.5
        _tab[k] = s * 0.6
    return _tab[k]

def saw(f, n, ph=0.0, vib=0, vr=5.2, vd=0.4):
    t = np.arange(n) / SR
    p = f * t + ph
    if vib: p = p + f * vib * np.sin(2 * np.pi * vr * t + ph * 9) / (2 * np.pi * vr) * np.clip(t / vd - .3, 0, 1)
    return np.interp(np.mod(p, 1), np.arange(4097) / 4096, sawtab(f))

def supersaw(f, dur, det=0.012, voices=7, a=.01, d=.4, s=.7, r=.12, bright=6000, vib=0):
    n = int((dur + r) * SR)
    o = np.zeros((2, n))
    for v in range(voices):
        k = (v / (voices - 1) - .5) * 2 if voices > 1 else 0
        x = saw(f * (1 + det * k * .5 * (1 + .1 * rng.random())), n, rng.random(), vib, 4.8 + rng.random())
        p = (k * .8 + 1) * np.pi / 4
        o[0] += x * np.cos(p); o[1] += x * np.sin(p)
    e = adsr(n, a, d, s, r)
    b = filt(o, 'low', min(bright, 19000))
    return b * e / voices ** .5

def pluck(f, dur, bright=5200, dec=.16):
    n = int((dur + .25) * SR)
    t = np.arange(n) / SR
    x = saw(f, n, rng.random()) + saw(f * 1.006, n, rng.random())
    lo, hi = filt(x, 'low', max(300, bright * .16)), filt(x, 'low', bright)
    k = np.exp(-t / (dec * .5))
    return (hi * k + lo * (1 - k)) * np.exp(-t / dec) * np.minimum(1, t / .002) * np.clip((n / SR - t) / .05, 0, 1)

def bell(f, dur, big=False):
    """A cast bell: hum, prime, minor-third tierce, quint, nominal and up."""
    n = int(dur * SR); t = np.arange(n) / SR
    P = [(.5, .55, 1.0), (1, .8, .62), (1.19, .72, .5), (1.5, .3, .36), (2, 1.0, .42), (2.52, .3, .2),
         (3.01, .42, .2), (3.98, .3, .13), (5.05, .2, .09), (6.2, .12, .06), (7.6, .08, .04)]
    o = np.zeros((2, n)); T = dur * (.42 if big else .5)
    for r, a, d in P:
        for s in (0, 1):   # every partial is a beating pair, which is what makes it sound cast
            ff = f * r * (1 + (s - .5) * (.0016 if big else .001) * (1 + rng.random()))
            y = a * np.sin(2 * np.pi * ff * t + rng.random() * 6.28) * np.exp(-t / (T * d))
            o[s] += y * .7; o[1 - s] += y * .4
    if big:   # Big Ben has been cracked since 1859
        o += .22 * np.sin(2 * np.pi * f * 2.13 * t) * np.exp(-t / .9) + .16 * np.sin(2 * np.pi * f * 3.37 * t) * np.exp(-t / .5)
    k = filt(rng.standard_normal(n), 'band', [900, 5200]) * np.exp(-t / .012) * .8
    return (o + k) * np.minimum(1, t / .0012) * np.clip((dur - t) / .4, 0, 1) * .4

def piano(m, dur, vel=.7):
    f = hz(m); L = min(6, dur + 1.6); n = int(L * SR); t = np.arange(n) / SR
    o = np.zeros((2, n)); B = .00035 * (1 + max(0, m - 60) * .04)
    for k in range(1, 26):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 12000: break
        a = k ** (-1.15 - (1 - vel) * .9) * (abs(np.sin(np.pi * k * .121)) + .12)
        tau = (3.4 - m * .022) / (1 + .22 * k)
        env = .72 * np.exp(-t / (tau * .35)) + .28 * np.exp(-t / (tau * 1.9))
        for s, dt in ((0, -.00035), (1, .0004)):
            y = a * np.sin(2 * np.pi * fk * (1 + dt) * t + k) * env
            o[s] += y * .75; o[1 - s] += y * .4
    o += filt(rng.standard_normal(n), 'low', 1800) * np.exp(-t / .011) * .16 * vel
    rel = np.where(t > dur, np.exp(-(t - dur) / .22), 1)
    return o * rel * np.minimum(1, t / .0015) * vel * .5

VOW = {'a': [(720, 90, 1), (1150, 110, .55), (2600, 160, .3), (3300, 200, .18)],
       'o': [(480, 80, 1), (850, 90, .5), (2500, 160, .16), (3200, 200, .1)],
       'u': [(340, 70, 1), (720, 90, .28), (2300, 160, .07)]}
def choir(m, dur, vowel='a', voices=6, a=.14, r=.35):
    n = int((dur + r) * SR); o = np.zeros((2, n)); f = hz(m)
    for v in range(voices):
        x = saw(f * (1 + rng.normal() * .0045), n, rng.random(), .011, 4.7 + rng.random() * 1.2, .5)
        x += filt(rng.standard_normal(n), 'high', 2500) * .015
        s = 1 + rng.normal() * .05
        y = sum(g * filt(x, 'band', [max(60, c * s - w), c * s + w]) for c, w, g in VOW[vowel])
        p = (rng.random() * 1.5 - .75 + 1) * np.pi / 4
        o[0] += y * np.cos(p); o[1] += y * np.sin(p)
    return o * adsr(n, a, 1, .9, r) / voices ** .5 * 1.5

def brass(f, dur, v=1):
    n = int((dur + .12) * SR); t = np.arange(n) / SR
    x = sum(saw(f * d, n, rng.random(), .006, 5.3) for d in (.997, 1, 1.004))
    lo, hi = filt(x, 'low', 700), filt(x, 'low', 4200)
    k = np.clip(t / .07, 0, 1) * (.45 + .55 * np.exp(-t / .5)) * v
    return (lo * (1 - k * .6) + hi * k) * adsr(n, .025, .5, .75, .12) * .4

# ── drums ────────────────────────────────────────────────────
def kick(g=1):
    n = int(.42 * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(46 + 130 * np.exp(-t / .022) + 260 * np.exp(-t / .004)) / SR
    return (np.tanh(np.sin(ph) * 1.8) * np.exp(-t / .15) + rng.standard_normal(n) * np.exp(-t / .002) * .25) * np.clip((.42 - t) / .05, 0, 1) * g
def snare(g=1):
    n = int(.4 * SR); t = np.arange(n) / SR
    return (filt(rng.standard_normal(n), 'band', [900, 9500]) * np.exp(-t / .085) * 1.1 + np.sin(2 * np.pi * (188 * t + 1.1 * (1 - np.exp(-t / .012)))) * np.exp(-t / .07) * .7) * g
def clap(g=1):
    n = int(.4 * SR); t = np.arange(n) / SR
    e = sum(np.where(t >= d, np.exp(-(t - d) / (.008 if d < .03 else .1)), 0) for d in (0, .011, .022, .033))
    return filt(rng.standard_normal(n), 'band', [1100, 6500]) * e * g * .8
def hat(d=.03, g=1):
    n = int((d * 5 + .02) * SR); t = np.arange(n) / SR
    return filt(rng.standard_normal(n), 'high', 7800) * np.exp(-t / d) * g
def taiko(f=62, g=1):
    n = int(1.5 * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-t / .03))) / SR
    return (np.sin(ph) * np.exp(-t / .33) + np.sin(ph * 1.59) * .35 * np.exp(-t / .16) + filt(rng.standard_normal(n), 'low', 1400) * np.exp(-t / .03) * .9) * g
def crash(dur=3.2, g=1):
    n = int(dur * SR); t = np.arange(n) / SR
    x = filt(rng.standard_normal((2, n)), 'high', 3600) * .7
    for f in (3170, 4210, 5330, 6790, 8120): x += np.sin(2 * np.pi * f * t + rng.random() * 6) * .035
    return x * (np.exp(-t / (dur * .28)) + .6 * np.exp(-t / .05)) * np.clip((dur - t) / .3, 0, 1) * g
def riser(dur, g=1):
    n = int(dur * SR); t = np.arange(n) / SR / dur
    x = rng.standard_normal((2, n)); o = np.zeros((2, n))
    B = 9
    for k in range(B):   # noise whose centre climbs from 300 Hz to 9 kHz
        c = 300 * 30 ** (k / (B - 1)); w = np.exp(-((t * (B - 1) - k) / .9) ** 2)
        o += filt(x, 'band', [c * .7, min(c * 1.4, 18000)]) * w
    tone = np.sin(2 * np.pi * np.cumsum(hz(40) * 2 ** (t * 3)) / SR) * .1 * t
    return (o + tone) * t ** 2 * g

def ir(rt, pre=.02, dark=5000, L=None):
    n = int((L or rt * 1.4) * SR); t = np.arange(n) / SR
    x = rng.standard_normal((2, n))
    y = filt(x, 'low', dark) * np.exp(-6.9 * t / rt) + filt(x, 'high', dark) * np.exp(-6.9 * t / (rt * .35)) * .5
    y *= np.minimum(1, t / .03)
    y = np.concatenate([np.zeros((2, int(pre * SR))), y], 1)
    return y / np.sqrt((y ** 2).sum(1, keepdims=True))
def verb(b, i): return np.stack([fftconvolve(b[c], i[c])[:N] for c in (0, 1)]).astype(np.float32)
def delay(b, t, fb=.4, n=5):
    o = np.zeros_like(b); d = int(t * SR); x = b
    for k in range(1, n + 1):
        x = filt(x, 'low', 4200)[::-1].astype(np.float32)
        o[:, d * k:] += x[:, :N - d * k] * fb ** k
    return o

# ── the notes ────────────────────────────────────────────────
E2, B3, E4, Fs4, Gs4 = 40, 59, 64, 66, 68
CH = {'E': [40, 52, 59, 64, 68], 'E/G#': [44, 52, 59, 64, 68], 'B': [47, 54, 59, 63, 66], 'B/D#': [39, 54, 59, 63, 66],
      'C#m': [37, 52, 56, 61, 64], 'A': [45, 52, 57, 61, 64], 'F#m': [42, 54, 57, 61, 64], 'Bsus': [47, 54, 59, 64, 66],
      'Aadd9': [45, 52, 59, 61, 64], 'E9': [40, 54, 59, 64, 68]}
VERSE = [(59, 1), (64, 1.5), (64, .5), (64, 1), (68, 1), (66, 1.5), (64, .5), (66, 1), (68, 1), (64, 1.5), (64, .5), (68, 1), (71, 1), (73, 3),
         (73, 1), (71, 1.5), (68, .5), (68, 1), (64, 1), (66, 1.5), (64, .5), (66, 1), (68, 1), (64, 1.5), (61, .5), (61, 1), (59, 1), (64, 3)]
CHOR = [(73, 1), (71, 1.5), (68, .5), (68, 1), (64, 1), (66, 1.5), (64, .5), (66, 1), (73, 1), (71, 1.5), (68, .5), (68, 1), (71, 1), (73, 3),
        (73, 1), (71, 1.5), (68, .5), (68, 1), (64, 1), (66, 1.5), (64, .5), (66, 1), (68, 1), (64, 1.5), (61, .5), (61, 1), (59, 1), (64, 3)]
HOOK = [[80, 78, 76, 71], [76, 80, 78, 71], [76, 78, 80, 76], [80, 76, 78, 71]]   # the hour chime, an octave up
STEPS = [0, 3, 6, 10]                                                             # its rhythm in sixteenths
bar = lambda b: b * BAR

pads, strs, lead, plk, bass, drum, bells, pno, voc, fx, crowd = (bus() for _ in range(11))

# River and city hum under everything, then the held breath.
n = N; t = np.arange(n) / SR + T0
amb = filt(rng.standard_normal((2, n)), 'band', [90, 700]) * .02 * (1 + .4 * np.sin(t * .7)) * np.clip((t - T0) / 4, 0, 1)
fx += (amb * np.where(t < 0, 1, np.clip((t - 158) / 8, .15, 1)) * np.clip((T1 - t) / 6, 0, 1)).astype(np.float32)
for m, g in ((40, .5), (47, .35), (52, .35), (59, .22), (66, .12)):
    x = supersaw(hz(m), 33.4, .008, 7, 5, 9, 1, .3, 900 if m < 55 else 1600)
    put(pads, x, T0, g * .5)
# Westminster Quarters, ending 13 seconds before the hour.
tt = -30.0
for ph in ([E4, Gs4, Fs4, B3], [E4, Fs4, Gs4, E4], [Gs4, E4, Fs4, B3], [B3, Fs4, Gs4, E4]):
    for i, m in enumerate(ph):
        put(bells, bell(hz(m) , 5.5), tt, .62, -.25)
        put(plk, pluck(hz(m + 12), .5, 3000, .3), tt, .05, .3)
        tt += .86 if i < 3 else 1.72
# Ten seconds of heartbeat.
for k in range(10):
    s = -10.0 + k; g = .45 + k * .055
    put(drum, taiko(58, 1), s, g); put(drum, taiko(52, .6), s + .22, g * .7)
    if k >= 5: put(drum, taiko(74, .7), s + .5, g * .8)
    if k >= 7: [put(drum, taiko(90, .5), s + q, g * .7) for q in (.25, .75)]
    put(plk, pluck(hz(76), .3, 2500 + k * 500, .1), s, .16)
put(fx, riser(9.6), -10, .42)
put(pads, supersaw(hz(47), 9.7, .02, 7, 6, 9, 1, .05, 2500), -10, .3)
put(pads, supersaw(hz(59), 9.7, .02, 7, 7, 9, 1, .05, 5000), -10, .22)

# Twelve strokes, one to a bar, with the band waking up underneath.
CB = ['E', 'E', 'C#m', 'C#m', 'A', 'A', 'E/G#', 'E/G#', 'F#m', 'A', 'B', 'B']
def pad(c, t, d, g, br, rr=.3, a=.05):
    for i, m in enumerate(CH[c][1:]): put(pads, supersaw(hz(m), d, .014, 7, a, 1.5, .85, rr, br), t, g * (.34 if i else .4))
def sub(c, t, d, g=1):
    m = CH[c][0]; m = m if m < 45 else m - 12
    n = int((d + .05) * SR); tq = np.arange(n) / SR; f = hz(m)
    x = np.sin(2 * np.pi * f * tq) + .35 * filt(saw(f, n), 'low', 420) + .16 * filt(saw(f * 2.003, n), 'low', 900)
    put(bass, x * adsr(n, .006, .6, .8, .05), t, g * .42)
def boom(t, g=1):
    n = int(3.4 * SR); q = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(30 + 62 * np.exp(-q / .16)) / SR) * np.exp(-q / .8) + filt(rng.standard_normal(n), 'low', 260) * np.exp(-q / .4) * .8
    put(fx, np.tanh(x * 1.6) * .8, t, g); put(fx, crash(4.5), t, g * .34)
for b in range(12):
    put(bells, bell(hz(52), 9, True), bar(b), 1.25 if b == 0 else 1.0)
    pad(CB[b], bar(b), BAR, .5 + b * .03, 1300 + b * 420, .3)
    if b >= 2:
        ar = CH[CB[b]][1:] ; seq = [ar[0] + 12, ar[2] + 12, ar[3] + 12, ar[1] + 24, ar[2] + 12, ar[3] + 12, ar[1] + 24, ar[2] + 24]
        for s in range(16): put(plk, pluck(hz(seq[s % 8]), .15, 700 + (b - 2) * 520, .12), bar(b) + s * BEAT / 4, .1 + b * .011, .5 * np.sin(s * 1.7))
    if b >= 4:
        [put(drum, kick(), bar(b) + q * BEAT, .5 + b * .025) for q in range(4 if b < 11 else 2)]
        sub(CB[b], bar(b), BAR * .96, .7)
    if b >= 6: [put(drum, hat(.022), bar(b) + (q + .5) * BEAT, .22, .2) for q in range(4 if b < 11 else 2)]
    if b >= 8: [put(drum, clap(), bar(b) + q * BEAT, .34) for q in ((1, 3) if b < 10 else ())]
for k in range(8): put(drum, snare(), bar(10) + k * BEAT / 2, .16 + k * .012)
for k in range(8): put(drum, snare(), bar(11) + k * BEAT / 4, .24 + k * .02)
for k in range(8): put(drum, snare(), bar(11) + 2 * BEAT + k * BEAT / 8, .34 + k * .02)
put(fx, riser(BAR * 3.6), bar(8), .5)
boom(0, 1.25)

# The hour chime becomes the anthem.
def groove(b, full=True):
    for q in range(4): put(drum, kick(), bar(b) + q * BEAT, .86)
    for q in (1, 3): put(drum, clap(), bar(b) + q * BEAT, .5); put(drum, snare(), bar(b) + q * BEAT, .36)
    for s in range(16): put(drum, hat(.05 if s % 4 == 2 else .016), bar(b) + s * BEAT / 4, .3 if s % 4 == 2 else .1 + .05 * (s % 2), .3 * (-1) ** s)
D1 = ['A', 'B', 'C#m', 'E', 'A', 'B', 'E', 'E/G#', 'C#m', 'A', 'E', 'B', 'C#m', 'A', 'F#m', 'B']
for i, c in enumerate(D1):
    b = 12 + i; two = i >= 8
    if b < 27: groove(b)
    else:
        [put(drum, taiko(60 + k * 4, .8), bar(b) + k * BEAT / 2, .6) for k in range(6)]
        put(drum, kick(), bar(b), .86)
    pad(c, bar(b), BAR, .92, 7500, .06, .01)
    for s in range(8):   # off-beat bass that leaves room for the kick
        if s % 2: sub(c, bar(b) + s * BEAT / 2, BEAT * .46, 1.0)
    h = HOOK[i % 4]
    for k, m in enumerate(h):
        d = [.75, .75, 1.0, 1.4][k] * BEAT
        s = bar(b) + STEPS[k] * BEAT / 4
        put(lead, supersaw(hz(m), d, .016, 7, .006, .3, .7, .1, 9500), s, .5)
        put(lead, supersaw(hz(m - 12), d, .012, 5, .006, .3, .7, .1, 5000), s, .3)
        if two: put(lead, supersaw(hz({80: 83, 78: 81, 76: 80, 71: 76}[m]), d, .014, 7, .006, .3, .7, .1, 9500), s, .24)
        put(bells, bell(hz(m), 2.4), s, .17, .35)
    ar = CH[c][1:]
    for s in range(16): put(plk, pluck(hz(ar[[0, 2, 3, 1, 3, 2, 1, 3][s % 8]] + (24 if s % 3 else 12)), .14, 6500, .1), bar(b) + s * BEAT / 4, .085, .7 * np.sin(s * 2.1))
    if two:
        for m in CH[c][2:]: put(voc, choir(m, BAR * .95, 'a', 4), bar(b), .22)
boom(bar(12), 1.1); boom(bar(20), .8)
[put(fx, crash(), bar(b), .24) for b in (16, 24)]
boom(bar(28), .9)

# Everything stops. A piano on its own.
for b, c, ms in ((28, 'Aadd9', [73, 71, 68]), (29, 'E/G#', [71, 68, 64]), (30, 'F#m', [69, 68, 66]), (31, 'Bsus', [66, 64])):
    for k, m in enumerate(CH[c]): put(pno, piano(m, BAR, .42), bar(b) + k * .05, .62)
    for k, m in enumerate(ms): put(pno, piano(m + 12, BEAT * 1.4, .5), bar(b) + (k + 1) * BEAT, .6) if b < 31 or k < 2 else None
    pad(c, bar(b), BAR, .2, 1100, 1.0, .5)

# Auld Lang Syne: once quietly, once with everything.
V1 = [['E'], ['B'], ['E'], ['A'], ['E'], ['B'], ['C#m', 'B'], ['E']]
C1 = [['E'], ['B'], ['E', 'E/G#'], ['A'], ['E'], ['B'], ['A', 'B'], ['E']]
V2 = [['E'], ['B/D#'], ['C#m', 'E/G#'], ['A'], ['E/G#'], ['F#m', 'B'], ['C#m', 'B'], ['E']]
C2 = [['A'], ['B'], ['C#m', 'E/G#'], ['A'], ['E/G#'], ['F#m', 'B'], ['A', 'B'], ['E']]
def tune(start, notes):
    s = bar(start) - BEAT
    for m, d in notes: yield s, m, d * BEAT; s += d * BEAT
def band(start, chords, lvl):
    for i, cs in enumerate(chords):
        d = BAR / len(cs)
        for j, c in enumerate(cs):
            t = bar(start + i) + j * d
            if lvl <= 1:
                ms = CH[c]
                for k in range(int(d / BEAT * 2)):
                    put(pno, piano([ms[0], ms[2], ms[3], ms[4], ms[3], ms[2], ms[3], ms[4]][k % 8] + (0 if k else 0), BEAT, .4 + .1 * lvl), t + k * BEAT / 2, .5)
                for m in ms[1:]: put(strs, supersaw(hz(m), d, .009, 6, .25, 2, .9, .4, 1800 + lvl * 1600, .004), t, .2 + .13 * lvl)
                if lvl: sub(c, t, d * .97, .75)
            else:
                pad(c, t, d, .8, 8500, .08, .012)
                for s in range(int(round(d / BEAT * 2))):
                    if s % 2: sub(c, t + s * BEAT / 2, BEAT * .46, 1)
                for m in CH[c][1:]: put(strs, supersaw(hz(m + 12), d, .01, 6, .06, 2, .9, .2, 6000, .005), t, .17)
                for s in range(int(round(d / BEAT * 4))): put(plk, pluck(hz(CH[c][1 + [0, 2, 3, 1][s % 4]] + (24 if s % 3 else 12)), .14, 7000, .1), t + s * BEAT / 4, .08, .7 * np.sin(s * 2.1))
band(32, V1, 0); band(40, C1, 1); band(48, V2, 2); band(56, C2, 2)
for s, m, d in tune(32, VERSE):
    put(pno, piano(m + 12, d, .72), s, .9); put(pno, piano(m, d, .55), s, .55); put(voc, choir(m, d * .97, 'u', 5), s, .34)
for s, m, d in tune(40, CHOR):
    put(pno, piano(m + 12, d, .8), s, .75)
    put(voc, choir(m, d * .97, 'o', 9), s, .5); put(voc, choir(m - 12, d * .97, 'o', 8), s, .42)
    put(strs, supersaw(hz(m + 12), d, .01, 7, .07, 2, .9, .2, 5200, .006), s, .32); put(lead, brass(hz(m), d * .95, .5), s, .22, .2)
for i in range(8):   # toms walk the chorus in
    for q in ((0, 2.5) if i < 4 else (0, 1.5, 2, 3)): put(drum, taiko(56, .8), bar(40 + i) + q * BEAT, .34 + i * .03)
for k in range(12): put(drum, snare(), bar(47) + BEAT + k * BEAT / 4, .1 + k * .025)
put(fx, riser(BAR * 2), bar(46), .42); [put(fx, crash(), bar(b), .2) for b in (40, 44)]
for st, tn in ((48, VERSE), (56, CHOR)):
    for s, m, d in tune(st, tn):
        put(lead, supersaw(hz(m + 12), d, .015, 7, .006, .5, .8, .08, 9000), s, .5); put(lead, supersaw(hz(m), d, .012, 5, .006, .5, .8, .08, 5000), s, .3)
        put(lead, brass(hz(m), d * .96), s, .42, -.2); put(lead, brass(hz(m - 12), d * .96), s, .32, .2)
        put(voc, choir(m, d * .97, 'a', 9), s, .55); put(voc, choir(m + 12, d * .97, 'a', 7), s, .3); put(voc, choir(m - 12, d * .97, 'a', 7), s, .4)
        put(bells, bell(hz(m + 12), 2.2), s, .16, .3)
for b in range(48, 63): groove(b)
for i in range(48, 63, 2):   # the chime answers over the top
    for k, m in enumerate(HOOK[(i // 2) % 4]): put(bells, bell(hz(m + 12), 2), bar(i) + (8 + k * 2) * BEAT / 4, .1, -.5)
for k in range(16): put(drum, taiko(54 + k * 2, .8), bar(63) + k * BEAT / 4, .3 + k * .03)
[put(fx, crash(), bar(b), .28) for b in (52, 60)]
boom(bar(48), 1.1); boom(bar(56), 1.0); put(fx, riser(BAR * 2), bar(62), .5)
# Last chord, last stroke.
F = bar(64)
boom(F, 1.4); put(bells, bell(hz(52), 14, True), F, 1.3)
for m in (28, 40, 52, 59, 64, 68, 71, 76, 80, 83, 88):
    put(pads, supersaw(hz(m), 6, .013, 7, .01, 3.2, .25, 5, 6500), F, .32)
for m in (52, 59, 64, 68, 71, 76): put(voc, choir(m, 5.5, 'a', 7, .05, 4.5), F, .3)
for k, m in enumerate((64, 71, 76, 80, 83, 88)): put(pno, piano(m, 6, .6), F + 6 + k * .3, .5)
for k, m in enumerate((80, 78, 76, 71)): put(bells, bell(hz(m), 6), F + 10.2 + k * 1.2, .3, .2)   # it signs off with the chime
put(bells, bell(hz(64), 8), F + 15.2, .34); put(pads, supersaw(hz(40), 9, .008, 7, 3, 9, 1, 5, 900), F + 8, .3); put(pads, supersaw(hz(59), 9, .008, 7, 3, 9, 1, 5, 1500), F + 8, .2)

# ── the crowd ────────────────────────────────────────────────
def shout(text, tmp, v, p, s):
    f = os.path.join(tmp, 'v.wav')
    subprocess.run(['espeak-ng', '-v', v, '-p', str(p), '-s', str(s), '-a', '180', '-w', f, text], check=True, capture_output=True)
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768; r = w.getframerate()
    x = np.interp(np.arange(0, len(x), r / SR * (1 + rng.normal() * .05)), np.arange(len(x)), x)
    i = np.argmax(np.abs(x) > .03); return x[i:]
with tempfile.TemporaryDirectory() as tmp:
    WORDS = ['Ten!', 'Nine!', 'Eight!', 'Seven!', 'Six!', 'Five!', 'Four!', 'Three!', 'Two!', 'One!']
    vs = ['en-gb+m%d' % i for i in range(1, 8)] + ['en-gb+f%d' % i for i in range(1, 5)] * 2 + ['en-gb-scotland+m3', 'en-gb-x-rp+f2', 'en-gb-x-gbclan+m4']
    for k, wd in enumerate(WORDS + ['Happy New Year!']):
        for v in range(44 if k < 10 else 60):
            x = shout(wd, tmp, vs[v % len(vs)], int(rng.integers(35, 95)), int(rng.integers(120, 165)))
            t = (-10 + k if k < 10 else 1.25) + rng.normal() * .05 + .02
            x = np.tanh(filt(x, 'band', [260, 4200]) * 3)
            put(crowd, x, t, (.05 + .05 * min(k, 10) / 10) * rng.uniform(.5, 1.2), rng.uniform(-.9, .9))
def cheer(dur, voices, a, d):
    """A crowd is a few hundred people each sliding about on a vowel."""
    n = int(dur * SR); t = np.arange(n) / SR; o = np.zeros((2, n))
    for v in range(voices):
        L = rng.uniform(.7, 2.4); m = int(L * SR); q = np.arange(m) / SR / L
        f0 = rng.uniform(180, 330) * (1.6 if rng.random() < .5 else 1)
        f = f0 * (1 + .5 * np.sin(np.pi * q ** rng.uniform(.5, 1.4)) * rng.uniform(.3, 1)) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * q * L))
        x = np.interp(np.mod(np.cumsum(f) / SR, 1), np.arange(4097) / 4096, sawtab(500)) + rng.standard_normal(m) * .25
        c = rng.uniform(.85, 1.2)
        y = filt(x, 'band', [620 * c, 980 * c]) + .6 * filt(x, 'band', [1050 * c, 1500 * c]) + .25 * filt(x, 'band', [2400 * c, 3300 * c])
        y *= np.sin(np.pi * q) ** .6
        s = rng.beta(1.1, 2.0) * (dur - L); i = int(s * SR); p = rng.uniform(.1, 1.45)
        o[0, i:i+m] += y * np.cos(p); o[1, i:i+m] += y * np.sin(p)
    o += filt(rng.standard_normal((2, n)), 'band', [500, 3800]) * .9 * voices ** .5 * .35
    for w in range(9):   # and somebody can always whistle
        L = .5; m = int(L * SR); q = np.arange(m) / m; i = int(rng.uniform(.1, dur * .7) * SR)
        f = rng.uniform(1900, 2700) * (1 + .3 * np.sin(np.pi * q)); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * q) * 1.2
        c = rng.random(); o[0, i:i+m] += s * c; o[1, i:i+m] += s * (1 - c)
    e = np.minimum(1, t / a) * np.where(t > a, np.exp(-(t - a) / d), 1) * np.clip((dur - t) / 1.5, 0, 1)
    return o * e / voices ** .5
put(crowd, cheer(16, 420, .25, 6.5), .05, .30)
put(crowd, cheer(8, 160, .3, 3), bar(12), .15); put(crowd, cheer(7, 140, .4, 2.6), bar(48), .15)
put(crowd, cheer(20, 460, .5, 7), F + .1, .32)

# ── mix ──────────────────────────────────────────────────────
print('mixing')
hall, room = ir(3.4, .03, 4200), ir(1.1, .008, 7000)
duck = np.ones(N, np.float32)
for b in list(range(12, 28)) + list(range(48, 63)):
    for q in range(4):
        i = int((bar(b) + q * BEAT - T0) * SR); m = int(.34 * SR); x = np.arange(m) / m
        duck[i:i+m] = np.minimum(duck[i:i+m], .28 + .72 * x ** .8)
soft = .45 + .55 * duck
pads *= duck; strs *= soft; plk *= soft; bass *= np.sqrt(duck); lead *= .7 + .3 * duck; voc *= .75 + .25 * duck
plk += delay(plk, BEAT * .75, .42) * .7; lead += delay(lead, BEAT * .75, .32, 3) * .45
send = bells * .5 + voc * .55 + strs * .4 + pads * .22 + lead * .24 + plk * .3 + pno * .32 + crowd * .5 + fx * .25
mix = pads * .8 + strs + lead * .82 + plk + bass * .95 + drum * .92 + bells * .72 + pno + voc * .9 + fx + crowd * 1.05
mix += verb(send, hall) * .62 + verb(drum * .3 + pno * .25, room) * .55
mix = filt(mix, 'high', 26)
mix += filt(mix, 'high', 6500) * .22          # air
# Slow bus compression, then a soft clip and a look-ahead limiter.
lev = np.sqrt(np.maximum(1e-9, np.convolve((mix ** 2).mean(0)[::64], np.ones(int(.25 * SR / 64)) / int(.25 * SR / 64), 'same')))
g = np.minimum(1, (0.2 / np.maximum(lev, 1e-6)) ** .45) * (1 + .0 * lev)
mix *= np.interp(np.arange(N), np.arange(len(g)) * 64, g)
ref = np.sqrt((mix[:, int((bar(12) - T0) * SR):int((bar(27) - T0) * SR)] ** 2).mean())
mix *= .235 / ref
mix = np.tanh(mix * 1.05) / 1.02
pk = np.abs(mix).max(0); w = int(.004 * SR)
from scipy.ndimage import maximum_filter1d, uniform_filter1d
lim = np.minimum(1, .93 / np.maximum(maximum_filter1d(pk, w * 2 + 1), 1e-6)); mix *= uniform_filter1d(lim, w)
mix *= np.clip((T1 - (np.arange(N) / SR + T0)) / 4, 0, 1)
out = sys.argv[1] if len(sys.argv) > 1 else 'score.mp3'
tmpw = tempfile.mktemp('.wav')
with wave.open(tmpw, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix.T, -1, 1) * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmpw, '-c:a', 'libmp3lame', '-b:a', '160k', out], check=True)
if len(sys.argv) > 2: os.replace(tmpw, sys.argv[2])
else: os.remove(tmpw)
print('wrote', out, os.path.getsize(out))
