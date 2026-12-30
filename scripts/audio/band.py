# Makes assets/audio/band.m4a and prints the note table for AU.BAND in game3d.js.
# Source: VSCO 2 Community Edition (Versilian Studios, CC0), 26 recordings. Usage: python3 scripts/audio/band.py <folder with the .wav files> (macOS: uses afconvert)
import sys, wave, subprocess, os, tempfile
import numpy as np
SR = 32000; src = sys.argv[1]
NOTES = [('piano', 3.4, [('Player_dyn2_rr1_%s' % n, m) for n, m in (('010', 41.06), ('014', 49.0), ('018', 57.02), ('022', 65.01), ('026', 73.04), ('030', 81.05))]),
         ('violin', 3.7, [('LLVln_ArcoVib_%s_p' % n, m) for n, m in (('C4', 60.22), ('E4', 64.07), ('A4', 69.02), ('C5', 71.99), ('E5', 76.05), ('G5', 79.03), ('C6', 84.01))]),
         ('cello', 4.6, [('susvib_%s_v1_1' % n, m) for n, m in (('G1', 43.0), ('B1', 47.01), ('D2', 50.04), ('F2', 53.0), ('A2', 56.99), ('C3', 59.99), ('E3', 63.98), ('G3', 67.02))]),
         ('harp', 3.0, [('KSHarp_%s_mf' % n, m) for n, m in (('C3', 47.97), ('G3', 54.91), ('D4', 61.88), ('A4', 68.89), ('G5', 78.93))])]
def read(p):
    w = wave.open(p); b = w.readframes(w.getnframes())
    if w.getsampwidth() == 3: a = np.frombuffer(b, np.uint8).reshape(-1, 3); x = (a[:, 0].astype(np.int32) | (a[:, 1].astype(np.int32) << 8) | (a[:, 2].astype(np.int8).astype(np.int32) << 16)) / 8388608
    else: x = np.frombuffer(b, np.int16) / 32768
    return x.reshape(-1, w.getnchannels()).mean(1), w.getframerate()
def resample(x, a, b):  # low-pass in the frequency domain, then read at the new rate
    n = int(len(x) * b / a); F = np.fft.rfft(x); k = n // 2 + 1; F = F[:k] if len(F) >= k else np.pad(F, (0, k - len(F))); return np.fft.irfft(F, n) * n / len(x)
out, table, at = [], {}, .1; out.append(np.zeros(int(.1 * SR)))
for name, dur, files in NOTES:
    table[name] = []
    for f, midi in files:
        x, sr = read(os.path.join(src, f + '.wav')); e = np.abs(x); st = max(0, int(np.argmax(e > e.max() * .04) - .004 * sr)); x = resample(x[st:st + int((dur + .5) * sr)], sr, SR)[:int(dur * SR)]
        rms = np.sqrt((x[:int(1.2 * SR)] ** 2).mean()); x = x * (.1 / rms); x = np.tanh(x * 1.0 / .9) * .9; fade = int(.35 * SR); x[-fade:] *= np.linspace(1, 0, fade) ** 2; x[:32] *= np.linspace(0, 1, 32)
        table[name].append([midi, round(at, 3)]); gap = np.zeros(int(.12 * SR)); out += [x, gap]; at += (len(x) + len(gap)) / SR
    table[name] = [dur, table[name]]
y = np.concatenate(out); tmp = tempfile.mktemp('.wav'); w = wave.open(tmp, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', '-q', '127', tmp, 'assets/audio/band.m4a'], check=True); os.remove(tmp)
print({k: v for k, v in table.items()}); print('peak', abs(y).max(), 'seconds', len(y) / SR, 'KB', os.path.getsize('assets/audio/band.m4a') // 1024)
