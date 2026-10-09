#!/usr/bin/env python3
"""Measure the Sonic 3 & Knuckles reference tracks that the soundtrack's `ref` fields come from.

The reference audio is the track list on https://sonichq.net/track-list/sonic-the-hedgehog-3-and-knuckles/
(MP3s are fetched once into tools/.refcache/, which is git-ignored). For each track this prints:
  * tempo candidates (onset-strength autocorrelation, beat / half-bar / bar periodicities),
  * the key (Krumhansl-Schmuckler on a 60 Hz - 2.5 kHz chromagram) and the strongest pitch classes,
  * the bass root per half bar (40-260 Hz chroma) - the chord-root motion of the loop,
  * the spectral centroid (brightness).
Only these coarse style parameters are used; no melodies are transcribed.

usage: python3 tools/analyze_reference.py [track-file-stem ...]      (needs numpy and ffmpeg)
"""
import os, subprocess, sys, urllib.request
import numpy as np

BASE = 'https://s3-us-west-2.amazonaws.com/shq-media/media/games/sonicthehedgehog3andknuckles/mp3/'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.refcache')
TRACKS = {  # reference file -> song in js/soundtrack.js
    '12-ice_cap_act_1': 'level', '13-ice_cap_act_2': 'level', '52-act_2_boss': 'boss', '36-s3_super_sonic': 'super',
    '01-s3_title_screen': 'title', '28-act_cleared': 'clear', '38-s3_extra_life': 'oneup', '49-game_over': 'gameover',
}
SR = 22050
PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


def load(stem, seconds=90):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, stem + '.mp3')
    if not os.path.exists(path):
        urllib.request.urlretrieve(BASE + stem + '.mp3', path)
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True, stdin=subprocess.DEVNULL).stdout
    return np.frombuffer(raw, dtype=np.float32)[:int(seconds * SR)]


def spectrogram(x, n, hop):
    w = np.hanning(n).astype(np.float32)
    frames = 1 + (len(x) - n) // hop
    idx = np.arange(n)[None, :] + hop * np.arange(frames)[:, None]
    return np.abs(np.fft.rfft(x[idx] * w, axis=1))


def tempo_candidates(x):
    hop = 256
    mag = spectrogram(x, 1024, hop)
    flux = np.maximum(0, np.diff(np.log1p(100 * mag), axis=0)).sum(axis=1)
    flux = np.maximum(flux - np.convolve(flux, np.ones(32) / 32, mode='same'), 0)
    fps = SR / hop
    ac = np.correlate(flux, flux, mode='full')[len(flux) - 1:]
    scored = []
    for bpm in np.arange(70, 200.25, 0.25):
        lag, score = fps * 60 / bpm, 0.0
        for k in (1, 2, 4):
            L = lag * k; m = int(L); g = L - m
            if m + 1 < len(ac):
                score += (ac[m] * (1 - g) + ac[m + 1] * g) / k ** 0.5
        scored.append((score, bpm))
    scored.sort(reverse=True)
    picks = []
    for s, b in scored:
        if all(abs(b - p) > 3 for _, p in picks):
            picks.append((s, b))
        if len(picks) == 3:
            break
    return [(round(float(b), 2), round(float(s / picks[0][0]), 2)) for s, b in picks]


def key_and_centroid(x):
    mag = spectrogram(x, 2048, 512)
    freqs = np.fft.rfftfreq(2048, 1 / SR)
    sel = (freqs > 60) & (freqs < 2500)
    pcs = np.mod(np.round(69 + 12 * np.log2(freqs[sel] / 440.0)), 12).astype(int)
    chroma = np.bincount(pcs, weights=(mag[:, sel] ** 2).sum(axis=0), minlength=12)
    best = max(((np.corrcoef(np.roll(prof, t), chroma)[0, 1], PC[t] + ' ' + mode)
                for t in range(12) for prof, mode in ((MAJ, 'major'), (MIN, 'minor'))))
    top = ' '.join(PC[i] for i in np.argsort(-chroma)[:5])
    centroid = float((mag * freqs).sum() / mag.sum())
    return best[1], top, centroid


def bass_roots(x, bpm, halves=32):
    n, half = 8192, 60 / bpm * 2
    freqs = np.fft.rfftfreq(n, 1 / SR)
    sel = (freqs > 40) & (freqs < 260)
    pcs = np.mod(np.round(69 + 12 * np.log2(freqs[sel] / 440.0)), 12).astype(int)
    out, t = [], 0.0
    while len(out) < halves and int((t + half) * SR) < len(x):
        seg, acc = x[int(t * SR):int((t + half) * SR)], np.zeros(12)
        for s in range(0, len(seg) - n, n // 2):
            acc += np.bincount(pcs, weights=np.abs(np.fft.rfft(seg[s:s + n] * np.hanning(n)))[sel] ** 2, minlength=12)
        out.append(PC[int(np.argmax(acc))] if acc.max() > 0 else '-')
        t += half
    return out


if __name__ == '__main__':
    for stem in (sys.argv[1:] or TRACKS):
        x = load(stem)
        key, top, centroid = key_and_centroid(x)
        line = f'{stem:20s} -> {TRACKS.get(stem, "?"):8s} key {key:9s} top {top:15s} centroid {centroid:5.0f} Hz'
        if len(x) > 10 * SR:
            cands = tempo_candidates(x)
            line += f'  tempo {cands}\n{"":24s}bass roots / half bar: ' + ' '.join(bass_roots(x, cands[0][0]))
        print(line)
