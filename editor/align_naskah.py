#!/usr/bin/env python3
"""align_naskah.py — ejaan naskah diselaraskan ke waktu kata transkrip Whisper -> {fps, total, words:[{w,s,e}]} (frame).

  python3 editor/align_naskah.py <naskah.txt> <transcript.json> <out.json> [--fps 30] [--tail 0.25]

Naskah boleh berformat file /sdcard/reditor (bagian "TEKS VO" ... "CATATAN LOOP") atau teks polos.
Baris arahan dalam [kurung siku] dan garis '---' diabaikan. Kata yang beda ejaan dibagi waktunya per huruf.
"""
import argparse, difflib, json, re, sys


def naskah_words(text):
    if 'TEKS VO' in text:
        text = text.split('TEKS VO', 1)[1]
        if 'CATATAN LOOP' in text:
            text = text.split('CATATAN LOOP', 1)[0]
    lines = [l for l in text.splitlines() if l.strip() and not l.lstrip().startswith('[') and not l.startswith('---')]
    return ' '.join(lines).replace('*', '').split()  # '*' = penanda tekanan baca di naskah, bukan kata


def align(naskah_text, transcript, fps=30, tail=0.25):
    N = naskah_words(naskah_text)
    T = [w for s in transcript['segments'] for w in s.get('words', [])]
    if not N or not T:
        raise ValueError('naskah atau transkrip kosong')
    norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
    a, b = [norm(w) for w in N], [norm(w['word']) for w in T]
    out = [None] * len(N)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1):
                out[i1 + k] = (T[j1 + k]['start'], T[j1 + k]['end'])
        elif j2 > j1 and i2 > i1:  # replace: bagi rentang waktu per huruf
            s, e = T[j1]['start'], T[j2 - 1]['end']
            L = [max(1, len(x)) for x in a[i1:i2]]
            tot, t = sum(L), s
            for k, l in enumerate(L):
                d = (e - s) * l / tot
                out[i1 + k] = (t, t + d)
                t += d
    for k in range(len(out)):  # kata naskah yang tidak terucap: tempel setelah tetangga
        if out[k] is None:
            p = out[k - 1][1] if k else 0
            out[k] = (p, p + 0.2)
    words = [{'w': w.strip('"'), 's': round(s * fps), 'e': round(e * fps)} for w, (s, e) in zip(N, out)]
    total = round((T[-1]['end'] + tail) * fps)
    return {'fps': fps, 'total': total, 'words': words}, len(N), len(T)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('naskah'); ap.add_argument('transcript'); ap.add_argument('out')
    ap.add_argument('--fps', type=int, default=30); ap.add_argument('--tail', type=float, default=0.25)
    a = ap.parse_args()
    d, nn, nt = align(open(a.naskah, encoding='utf-8').read(), json.load(open(a.transcript)), a.fps, a.tail)
    json.dump(d, open(a.out, 'w'), ensure_ascii=False)
    print(f'{nn} kata naskah / {nt} kata transkrip -> {a.out} ({d["total"]} frame)')


if __name__ == '__main__':
    sys.exit(main())
