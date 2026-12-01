#!/usr/bin/env python3
"""Pakai ejaan captionText untuk takarir (waktu tetap dari transkrip Whisper).
Whisper sering salah dengar (mis. "1mb", "cetakin") dan menggabung angka+satuan ("128GB"); token captionText diselaraskan ke
kata Whisper dengan difflib. Blok yang tidak cocok dibagi rata di rentang waktu blok Whisper yang sejajar.
"""
import difflib, json, re, sys

path = sys.argv[1] if len(sys.argv) > 1 else "src/timeline.stick.json"
T = json.load(open(path, encoding="utf-8"))
EQ = {"gb": "giga", "giga": "giga", "disitulah": "di situlah", "kemana": "ke mana"}


def norm(w):
    w = re.sub(r"[^\w]", "", w.lower())
    return EQ.get(w, w)


def split_whisper(words):
    out = []
    for w in words:
        m = re.fullmatch(r"(\d+)(gb)([.,?!]*)", w["word"].strip(), re.I)
        if m:  # "128GB" -> "128" + "GB"
            mid = (w["startFrame"] + w["endFrame"]) // 2
            out.append({"word": m.group(1), "startFrame": w["startFrame"], "endFrame": mid})
            out.append({"word": "GB" + m.group(3), "startFrame": mid, "endFrame": w["endFrame"]})
        else:
            out.append(w)
    return out


for sc in T["fullScenes"]:
    ww = split_whisper(sc.get("wordTimings") or [])
    cap = sc["captionText"].split()
    if not ww:
        continue
    a = [norm(w["word"]) for w in ww]
    b = [norm(c) for c in cap]
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    res = []
    for _op, i1, i2, j1, j2 in sm.get_opcodes():
        if j1 == j2:
            continue
        if i1 == i2:  # kata naskah tanpa padanan: tempel ke kata sebelumnya (durasi pendek)
            base = res[-1]["endFrame"] if res else ww[0]["startFrame"]
            for c in cap[j1:j2]:
                res.append({"word": c, "startFrame": base, "endFrame": base + 3})
            continue
        s0, s1 = ww[i1]["startFrame"], ww[i2 - 1]["endFrame"]
        n = j2 - j1
        for k, c in enumerate(cap[j1:j2]):
            res.append({"word": c, "startFrame": round(s0 + (s1 - s0) * k / n), "endFrame": round(s0 + (s1 - s0) * (k + 1) / n)})
    sc["wordTimings"] = res
json.dump(T, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for sc in T["fullScenes"]:
    print(f'{sc["id"]:14s} {sc["startFrame"]/30:5.1f}s  ' + " ".join(w["word"] for w in sc["wordTimings"]))
