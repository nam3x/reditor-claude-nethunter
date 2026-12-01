# Selaraskan ejaan naskah (bagian TEKS VO) ke waktu kata transkrip.
# python3 editor/align_naskah.py <naskah.txt> <transcript.json> <out.json>
import json, re, difflib, sys
FPS = 30
naskah = open(sys.argv[1], encoding='utf-8').read()
body = naskah.split('TEKS VO')[1].split('CATATAN LOOP')[0]
lines = [l for l in body.splitlines() if l.strip() and not l.startswith('[') and not l.startswith('---')]
N = ' '.join(lines).split()
tr = json.load(open(sys.argv[2]))
T = [w for s in tr['segments'] for w in s['words']]
norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
a, b = [norm(w) for w in N], [norm(w['word']) for w in T]
out = [None] * len(N)
sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): out[i1 + k] = (T[j1 + k]['start'], T[j1 + k]['end'])
    elif j2 > j1:  # replace: bagi rentang waktu per huruf
        s, e = T[j1]['start'], T[j2 - 1]['end']
        L = [max(1, len(x)) for x in a[i1:i2]]; tot = sum(L); t = s
        for k, l in enumerate(L):
            d = (e - s) * l / tot; out[i1 + k] = (t, t + d); t += d
for k in range(len(out)):  # isi yang kosong dari tetangga
    if out[k] is None:
        p = out[k - 1][1] if k else 0
        out[k] = (p, p + 0.2)
words = [{'w': w.strip('"'), 's': round(s * FPS), 'e': round(e * FPS)} for w, (s, e) in zip(N, out)]
total = round((T[-1]['end'] + 0.25) * FPS)
json.dump({'fps': FPS, 'total': total, 'words': words}, open(sys.argv[3], 'w'), ensure_ascii=False)
print(len(N), len(T), 'total', total)
for w in words: print(w['w'], round(w['s']/FPS,2), end=' | ')
