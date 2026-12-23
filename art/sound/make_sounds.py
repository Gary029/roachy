# All sounds are made here from plain waves and noise. Nothing is downloaded or sampled.
import numpy as np, wave, sys, os
SR = 44100; rng = np.random.default_rng(3); out = sys.argv[1]
T = lambda s: np.arange(int(SR * s)) / SR
def env(t, a, d): return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def sweep(f0, f1, t): k = t / t[-1]; f = f0 * (f1 / f0) ** k; return np.sin(2 * np.pi * np.cumsum(f) / SR)
def lp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * np.exp(-(np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / np.log(hi / lo) * 2) ** 2), len(x))
def at(parts, total):
    y = np.zeros(int(SR * total))
    for s, x in parts: i = int(SR * s); n = min(len(x), len(y) - i); y[i:i + n] += x[:n]
    return y
def bell(f, d=.35, g=1): t = T(d * 3); return g * env(t, .004, d) * (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / .1) + .15 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / .05))
def chirp(f0, f1, d): t = T(d); return sweep(f0, f1, t) * np.sin(np.pi * t / d) ** .7 + .25 * sweep(f0 * 2, f1 * 2, t) * np.sin(np.pi * t / d)
def save(n, x, peak=.7):
    x = x / np.abs(x).max() * peak; f = min(len(x), 400); x[-f:] *= np.linspace(1, 0, f); x[:60] *= np.linspace(0, 1, 60)
    with wave.open(os.path.join(out, n + '.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    print(n, '%.2fs' % (len(x) / SR), 'peak', peak)
t = T(.22); save('Pick', at([(0, bell(660, .06)), (.06, bell(990, .08))], .4), .5)
save('Hello', at([(0, chirp(520, 880, .16)), (.19, chirp(700, 1250, .2)), (.42, chirp(1100, 1500, .12))], .6), .55)
save('Talk', at([(0, chirp(620, 760, .06)), (.09, chirp(700, 600, .06)), (.18, chirp(640, 820, .07))], .3), .32)
t = T(.35); save('Slap', env(t, .001, .035) * bp(rng.standard_normal(len(t)), 700, 4500) * 2.2 + env(t, .002, .06) * sweep(190, 60, t) * 1.4, .85)
t = T(.8); save('Spray', bp(rng.standard_normal(len(t)), 3500, 12000) * np.minimum(1, t / .03) * np.minimum(1, (t[-1] - t) / .18), .5)
save('Cup', at([(0, bell(1870, .16)), (.0, bell(2790, .1, .6)), (.07, bell(1890, .1, .4))], .6), .6)
C = [523.25, 659.25, 783.99, 1046.5]; save('Cheer', at([(i * .085, bell(f, .2)) for i, f in enumerate(C)] + [(.36, bell(1318.5, .35, .8)), (.36, bell(1046.5, .35, .7)), (.36, bell(783.99, .35, .6))], 1.4), .62)
p = []; s = 0
while s < 1.0: x = T(.012); p.append((s, env(x, .0008, .003) * bp(rng.standard_normal(len(x)), 2200, 7000) * rng.uniform(.4, 1))); s += rng.uniform(.018, .04)
save('Skitter', at(p, 1.05), .4)
t = T(.18); save('Pop', sweep(300, 950, t) * env(t, .003, .05), .5)
save('Wash', at([(i * .17, chirp(900 + 90 * (i % 2), 1250 + 90 * (i % 2), .11) * .8) for i in range(6)], 1.1), .3)
save('TooFast', at([(0, chirp(740, 520, .16)), (.2, chirp(560, 380, .22))], .5), .45)
save('Bye', at([(0, bell(783.99, .1)), (.1, bell(523.25, .16))], .5), .45)
# Brave steps: crumbs, wings, the torch switch, progress ticks and Roachy's giggle.
p = []
for s in (0, .13, .27, .38): x = T(.05); p.append((s, env(x, .001, .012) * bp(rng.standard_normal(len(x)), 900, 3800) * rng.uniform(.6, 1)))
save('Crunch', at(p, .5), .4)
t = T(1.25); save('Flutter', bp(rng.standard_normal(len(t)), 180, 1400) * (.55 + .45 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * t / t[-1]) ** .6, .42)
save('Tick', bell(1174.7, .07), .3)
x = T(.03); save('Click', at([(0, env(x, .0006, .004) * bp(rng.standard_normal(len(x)), 1500, 6000)), (.05, env(x, .0006, .003) * bp(rng.standard_normal(len(x)), 2500, 8000) * .6)], .12), .45)
save('Giggle', at([(i * .1, chirp(1150 - 60 * i, 1500 - 70 * i, .075)) for i in range(5)], .6), .4)
