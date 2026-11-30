"""Original score for the STS film (no stock music). 84 BPM, D major / B minor.
Layers per act: wavetable pad, Karplus-Strong plucked arpeggios, sub bass, soft shaker, and a recurring
four-note FM-bell "sketch motif" on story beats. Returns a stereo float array at 48 kHz."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve

SR = 48000
BPM = 84.0
BEAT = 60.0 / BPM
rng = np.random.default_rng(84)

def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)

# band-limited saw wavetable (one cycle)
_TL = 4096
_ph = np.arange(_TL) / _TL
_SAW = sum(np.sin(2 * np.pi * k * _ph) / k for k in range(1, 24)) * (2 / np.pi)

def wt_tone(f, n, detune=0.0):
    phase = (np.arange(n) * (f * (1 + detune)) / SR + rng.uniform()) % 1.0
    return np.interp(phase * _TL, np.arange(_TL), _SAW)

def env_adsr(n, a=1.2, r=1.4):
    i = np.arange(n) / SR
    e = np.minimum(1, i / a) * np.minimum(1, (n / SR - i) / r)
    return np.clip(e, 0, 1)

def pad(chord, dur, cutoff=1300):
    n = int(dur * SR)
    x = np.zeros(n)
    for m in chord:
        x += wt_tone(hz(m), n, -0.004) + wt_tone(hz(m), n, 0.004)
    x = sosfilt(butter(2, cutoff, "lowpass", fs=SR, output="sos"), x)
    return x * env_adsr(n) / (2 * len(chord))

def pluck(f, dur=1.6, bright=0.5, decay=0.996):
    """Karplus-Strong plucked string via a recursive comb filter (vectorized with lfilter)."""
    n = int(dur * SR)
    N = max(2, int(round(SR / f)))
    burst = rng.uniform(-1, 1, N)
    burst = lfilter([bright, 1 - bright], [1], burst)          # soften the attack
    x = np.zeros(n); x[:N] = burst
    a = np.zeros(N + 2); a[0] = 1; a[N] = -0.5 * decay; a[N + 1] = -0.5 * decay
    y = lfilter([1], a, x)
    y = sosfilt(butter(1, 3200, "lowpass", fs=SR, output="sos"), y)
    fade = np.minimum(1, (n - np.arange(n)) / (0.08 * SR))
    return y * fade / (np.max(np.abs(y)) + 1e-9)

def sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * env_adsr(n, 0.4, 0.8)

def shaker():
    n = int(0.09 * SR); t = np.arange(n) / SR
    x = sosfilt(butter(2, [5000, 11000], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    return x * np.exp(-t * 55) / 3

def bell(f, dur=2.4):
    n = int(dur * SR); t = np.arange(n) / SR
    idx = 2.2 * np.exp(-t * 3.0)
    return np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 1.8)

# chord progressions (MIDI), one chord per 2 bars
PROG = {
    "miss":   [[47, 54, 59, 61, 66], [43, 50, 55, 57, 62], [40, 47, 52, 55, 59], [42, 49, 54, 59, 61]],     # Bm9 G9 Em7 F#sus
    "world":  [[38, 50, 54, 57, 62], [37, 49, 52, 57, 61], [35, 47, 50, 54, 57], [43, 50, 54, 59, 62]],     # D A/C# Bm7 Gmaj7
    "survey": [[43, 50, 54, 59, 62], [42, 50, 54, 57, 62], [40, 50, 52, 55, 59], [45, 52, 57, 61, 64]],     # Gmaj7 D/F# Em7 A
    "idea":   [[35, 50, 54, 57, 62], [43, 50, 54, 57, 59], [38, 50, 54, 57, 62], [45, 52, 54, 57, 61]],     # Bm7 Gmaj9 D A6
    "build":  [[38, 50, 54, 57, 62], [35, 47, 50, 54, 57], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]],     # D Bm7 G A
    "found":  [[43, 50, 55, 59, 62], [45, 52, 57, 61, 64], [42, 49, 54, 57, 61], [47, 54, 59, 62, 66]],     # G A F#m7 Bm
    "close":  [[43, 50, 54, 59, 62], [45, 52, 57, 61, 64], [38, 50, 54, 57, 62], [38, 50, 54, 57, 62]],     # Gmaj7 A D D
}
FEEL = {  # pad gain, pluck: (gain, steps per beat), sub gain, shaker gain, pad cutoff
    "miss":   (1.0, (0.00, 0), 0.0, 0.00, 900),
    "world":  (0.8, (0.22, 2), 0.0, 0.00, 1200),
    "survey": (0.7, (0.20, 1), 0.0, 0.00, 1300),
    "idea":   (0.7, (0.24, 2), 0.25, 0.05, 1500),
    "build":  (0.7, (0.26, 2), 0.35, 0.07, 1500),
    "found":  (0.8, (0.28, 2), 0.40, 0.07, 1800),
    "close":  (0.9, (0.18, 1), 0.30, 0.00, 1300),
}
MOTIF = [74, 81, 78, 76]   # D5 A5 F#5 E5: the "sketch" motif

def make_score(acts, total, motif_times):
    n = int(total * SR) + SR
    L = np.zeros(n); R = np.zeros(n)
    bar = 4 * BEAT
    for act in acts:
        aid, a0, a1 = act["id"], act["start"], act["end"]
        pg, (plg, steps), sg, shg, cut = FEEL[aid]
        prog = PROG[aid]
        t, k = a0, 0
        while t < a1:
            chord = prog[k % len(prog)]
            dur = 2 * bar + 1.5
            seg = pad(chord, dur, cut) * pg
            i0 = int(t * SR); i1 = min(n, i0 + len(seg))
            L[i0:i1] += seg[: i1 - i0] * 0.9; R[i0:i1] += np.roll(seg, 300)[: i1 - i0] * 0.9
            if sg > 0:
                b = sub(hz(chord[0] - 12 if chord[0] > 40 else chord[0]), 2 * bar + 0.5) * sg
                L[i0:i0 + len(b)] += b[: max(0, n - i0)]; R[i0:i0 + len(b)] += b[: max(0, n - i0)]
            if plg > 0:
                tones = sorted(chord[1:]) + [chord[2] + 12]
                pattern = [0, 2, 1, 3, 2, 4, 1, 3]
                for s in range(int(2 * 4 * steps)):
                    ts = t + s * BEAT / steps
                    if ts >= a1 - 0.3: break
                    m = tones[pattern[s % len(pattern)] % len(tones)] + 12
                    vel = 0.7 + 0.3 * ((s * 37) % 7) / 6
                    p = pluck(hz(m), 1.8, 0.45) * plg * vel
                    j0 = int(ts * SR); j1 = min(n, j0 + len(p))
                    pan = 0.5 + 0.35 * np.sin(s * 1.3)
                    L[j0:j1] += p[: j1 - j0] * (1 - pan); R[j0:j1] += p[: j1 - j0] * pan
            if shg > 0:
                for s in range(16):
                    ts = t + (s + 0.5) * BEAT / 2
                    if ts >= a1: break
                    h = shaker() * shg * (1.0 if s % 2 else 0.6)
                    j0 = int(ts * SR); j1 = min(n, j0 + len(h))
                    L[j0:j1] += h[: j1 - j0] * 0.8; R[j0:j1] += h[: j1 - j0]
            t += 2 * bar; k += 1
    # the sketch motif on story beats
    for mt in motif_times:
        for i, m in enumerate(MOTIF):
            b = bell(hz(m)) * 0.22
            j0 = int((mt + i * BEAT / 2) * SR); j1 = min(n, j0 + len(b))
            if j0 < 0 or j0 >= n: continue
            L[j0:j1] += b[: j1 - j0] * (0.6 + 0.1 * i); R[j0:j1] += b[: j1 - j0] * (0.9 - 0.1 * i)
    # stereo reverb (synthetic hall)
    m = int(2.6 * SR); tt = np.arange(m) / SR
    irL = rng.standard_normal(m) * np.exp(-tt / 0.75); irR = rng.standard_normal(m) * np.exp(-tt / 0.75)
    irL /= np.abs(irL).sum() / 25; irR /= np.abs(irR).sum() / 25
    L = 0.72 * L + 0.28 * fftconvolve(L, irL)[:n]
    R = 0.72 * R + 0.28 * fftconvolve(R, irR)[:n]
    hp = butter(2, 45, "highpass", fs=SR, output="sos")
    L, R = sosfilt(hp, L), sosfilt(hp, R)
    peak = max(np.max(np.abs(L)), np.max(np.abs(R))) + 1e-9
    return np.stack([L / peak, R / peak], 1)
