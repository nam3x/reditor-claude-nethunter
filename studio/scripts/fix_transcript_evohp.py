#!/usr/bin/env python3
"""Rapikan ejaan transkrip evolusi HP untuk takarir. Waktu tiap kata TIDAK diubah.
- token yang diawali , . - digabung ke kata sebelumnya ("6" ",05" -> "6,05")
- salah dengar Whisper diganti ejaan naskah ("copper" -> "koper")
- pasangan kata yang semestinya satu kata digabung ("sua foto" -> "swafoto")
Pakai: python3 scripts/fix_transcript_evohp.py transcript.evohp.json transcript.evohp.fixed.json
"""
import json, re, sys

FIX = {
    "hampil": "hampir", "batranya": "Baterainya", "copper": "koper", "telefon": "telepon",
    "telefonnya": "teleponnya", "menelefon": "menelepon", "menelefonmu": "meneleponmu", "menelpon": "Menelepon",
    "patent": "paten", "luis": "Louis", "san": "Saint", "dekat": "nekat", "trotor": "trotoar", "engle": "Engel",
    "dynatec": "DynaTAC", "mendalpon": "menelepon", "rasa": "terasa", "popworth": "Papworth",
    "fodafone": "Vodafone", "rachel": "Richard", "release": "merilis", "emoticon": "emotikon",
    "monochrome": "monokrom", "kioseram": "Kyocera", "rilis": "merilis", "may": "Mei", "jephon": "J-Phone",
    "jsh-04": "J-SH04", "menyerimnya": "mengirimnya", "razer": "Razr", "fashion": "fesyen", "ngerilis": "merilis",
    "kila": "gila", "8igb": "8 GB", "kb": "KB", "keukuran": "ke ukuran", "kebatu": "ke batu",
    "catakins": "Cetakinds", "saku": "saku", "didalamnya": "di dalamnya", "kemanapun": "ke mana pun",
    "game": "game", "batam": "Batam", "halo": "Halo", "natal": "Natal", "6.110": "6110", "3995": "3.995",
    "$4,000": "$4.000", "genggam": "genggam", "hape": "HP", "ojek": "ojek",
}
EXACT = {"Genggam": "genggam", "Trotoar": "trotoar", "Trotor": "trotoar", "Saku": "saku", "Game": "game"}
MERGE = {("pas", "cabaiar"): "pascabayar", ("sua", "foto"): "swafoto", ("di", "pasang"): "dipasang",
         ("di", "uji"): "diuji", ("sini", "lah"): "sinilah"}


def split_punct(w):
    m = re.match(r"^(.*?)([\.,!\?;:]*)$", w)
    return m.group(1), m.group(2)


def main(src, dst):
    d = json.load(open(src, encoding="utf-8"))
    out_segments = []
    for s in d["segments"]:
        words = []
        for w in s["words"]:
            tok = w["word"].strip()
            if words and re.match(r"^[,\.\-]\S", tok):
                words[-1]["word"] += tok
                words[-1]["end"] = w["end"]
                continue
            words.append({"word": tok, "start": w["start"], "end": w["end"]})
        # gabung pasangan
        merged = []
        for w in words:
            if merged:
                a, _ = split_punct(merged[-1]["word"]); b, pb = split_punct(w["word"])
                key = (a.lower(), b.lower())
                if key in MERGE:
                    merged[-1] = {"word": MERGE[key] + pb, "start": merged[-1]["start"], "end": w["end"]}
                    continue
            merged.append(dict(w))
        for w in merged:
            core, p = split_punct(w["word"])
            if core in EXACT:
                w["word"] = EXACT[core] + p
                continue
            fix = FIX.get(core.lower())
            if fix:
                if core[:1].isupper() and fix[:1].islower():
                    fix = fix[:1].upper() + fix[1:]
                w["word"] = fix + p
        out_segments.append({**s, "words": merged, "text": " ".join(x["word"] for x in merged)})
    d["segments"] = out_segments
    d.pop("word_segments", None)
    json.dump(d, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    n = sum(len(s["words"]) for s in out_segments)
    print(f"OK {dst}: {n} kata")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
