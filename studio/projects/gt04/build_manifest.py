#!/usr/bin/env python3
"""Storyboard Shorts "Kok HP kerasa getar, padahal nggak ada notif?" -> projects/gt04/manifest.json (StickExplainer)
Preset: Stick-figure Kok Bisa (Cetakinds), 9:16. Tokoh oranye = penonton. Kerangka A (paradoks "kok bisa").
VO 04getarhantu.mp3 apa adanya (tempo 2,64 kata/dtk). Anchor mengikuti ejaan transkrip Whisper ("alaram", "cetakins").
"""
import json, os

S = []


def sc(id, shot, mood, cap, anchor=None, **kw):
    d = {"id": id, "shot": shot, "mood": mood, "visualType": "stick", "captionText": cap}
    if anchor:
        d["anchor"] = anchor
    d.update(kw)
    S.append(d)


sc("g01-getar", "phone", "indoor", "HP-mu getar di saku. Kamu cek, nggak ada apa-apa.", "hpmu getar disaku", energy="T3",
   ui=[{"type": "hookText", "text": "GETAR, TAPI KOSONG?"}, {"type": "mark", "text": "?", "at": "apa-apa"}],
   expr="shock", expr2={"expr": "confused", "at": "cek"},
   sfx=[{"file": "sfx_hum", "vol": 0.55}, {"file": "sfx_notif", "at": "getar", "frac": 0.3, "vol": 0.45}])
sc("g02-rusak", "face", "indoor", "Bukan HP-mu yang rusak.", "bukan hpmu yang",
   ui=[{"type": "strike", "text": "HP RUSAK", "at": "rusak"}], expr="smug")
sc("g03-nama", "board", "indoor", "Ini sudah diteliti, dan namanya keren: getaran hantu. Phantom vibration.", "ini sudah diteliti",
   transitionIn="flash", energy="T2",
   ui=[{"type": "tag", "text": "GETARAN HANTU", "color": "#7C3AED", "at": "getaran"},
       {"type": "stamp", "text": "PHANTOM VIBRATION", "at": "phantom"}],
   expr="happy", pose="point", sfx=[{"file": "motif_q", "at": "hantu", "frac": 0.5, "vol": 0.5}])
sc("g04-otak", "board", "indoor", "Otakmu terlalu sering menunggu notif, sampai gesekan kain atau kedutan otot kecil di paha dikira getaran HP.",
   "otakmu terlalu sering",
   ui=[{"type": "chips", "items": [{"t": "🧠 nunggu notif terus", "at": "menunggu"}, {"t": "👖 gesekan kain", "at": "gesekan"},
                                   {"t": "💪 kedutan otot", "at": "kedutan"}, {"t": "= dikira getaran HP", "at": "dikira"}]}],
   expr="neutral", pose="point")
sc("g05-alarm", "under", "indoor", "Ibarat alarm yang terlalu sensitif: lebih baik salah bunyi daripada kelewatan.", "ibarat alaram yang",
   ui=[{"type": "tag", "text": "🚨 ALARM TERLALU SENSITIF", "color": "#DC2626", "at": "alarm"}, {"type": "mark", "text": "!", "at": "kelewatan"}],
   expr="worried", expr2={"expr": "squint", "at": "lebih"})
sc("g06-umum", "face", "indoor", "Dan ini umum banget.", "dan ini umum", energy="T2", transitionIn="cut",
   ui=[{"type": "stamp2", "text": "UMUM BANGET ✓", "at": "umum"}], expr="happy")
sc("g07-survei", "board", "indoor", "Survei ke staf rumah sakit dan mahasiswa menemukan kebanyakan dari mereka pernah mengalaminya.",
   "survei ke staf", energy="T3", major=True,
   ui=[{"type": "chips", "items": [{"t": "🏥 staf medis: 68%", "at": "rumah"}, {"t": "🎓 mahasiswa: 89%", "at": "mahasiswa"},
                                   {"t": "= kebanyakan pernah ✓", "at": "kebanyakan"}]}],
   expr="shock", pose="point", sfx=[{"file": "motif_res", "at": "kebanyakan", "frac": 0.2, "vol": 0.5}])
sc("g08-komen", "tip", "indoor", "Kamu pernah? Ketik pernah di komentar.", "kamu pernah ketik",
   ui=[{"type": "comment", "text": "Pernah! Tiap hari malah", "at": "ketik"}], expr="smug", pose="wave")
sc("g09-cta", "tip", "indoor", "Ikuti Cetakinds, tiap hari satu kok bisa dari HP yang kamu pegang.", "ikuti cetakins tiap",
   endcard=True, expr="happy", pose="wave")
sc("g10-loop", "phone", "indoor", "Jadi lain kali kalau", "jadi lain kali", expr="neutral",
   sfx=[{"file": "sfx_hum", "vol": 0.45}])

SOURCES = [
    ("Rothberg dkk., BMJ", "2010", "Rothberg MB dkk., Phantom vibration syndrome among medical staff: a cross sectional survey, BMJ 2010;341:c6914",
     "https://www.bmj.com/content/341/bmj.c6914", "115 dari 169 staf medis (68%) pernah merasakan getaran hantu",
     ["g03-nama", "g07-survei"]),
    ("Drouin dkk., CHB", "2012", "Drouin M, Kaiser DH, Miller DA, Phantom vibrations among undergraduates: Prevalence and associated psychological characteristics, Computers in Human Behavior 28 (2012) 1490-1496",
     "https://doi.org/10.1016/j.chb.2012.03.013", "89% dari 290 mahasiswa pernah merasakan getaran hantu", ["g07-survei"]),
    ("Wikipedia", "", "Phantom vibration syndrome - Wikipedia", "https://en.wikipedia.org/wiki/Phantom_vibration_syndrome",
     "sensasi lain (mis. gesekan pakaian, kontraksi otot) disalahartikan sebagai getaran HP", ["g04-otak"]),
]

manifest = {
    "projectTitle": "Kok HP kerasa getar padahal nggak ada notif",
    "mode": "short", "fps": 30,
    "audioPath": "audio/voiceover_gt04.mp3",
    "musicPath": "stick/gt04/music.wav", "musicVolume": 0.14,
    "style": {"preset": "stickfigure-kokbisa", "brand": "Cetakinds", "caption": "poppins", "confirmed": True, "look": "stick"},
    "disclaimer": None,
    "keywords": ["getar", "saku", "rusak", "diteliti", "hantu", "phantom", "vibration", "otakmu", "notif", "kain", "otot", "paha",
                 "alarm", "sensitif", "umum", "survei", "mahasiswa", "kebanyakan", "pernah"],
    "bigWords": ["hantu", "sensitif", "kebanyakan"],
    "thumbnail": {"text": ["HP GETAR, TAPI NGGAK ADA NOTIF?", "GETARAN HANTU", "OTAKMU YANG SALAH?"], "coverFrame": 20},
    "upload": {
        "title": "Kok HP Kerasa Getar, Padahal Nggak Ada Notif?",
        "description": "Pernah ngerasa HP getar di saku, pas dicek nggak ada notif apa-apa? Bukan HP-mu yang rusak. Namanya getaran hantu (phantom vibration): otak yang terlalu sering menunggu notif bisa mengira gesekan kain atau kedutan otot sebagai getaran HP. Survei ke staf rumah sakit dan mahasiswa menemukan kebanyakan dari mereka pernah mengalaminya.\n\nKamu pernah? Ketik \"pernah\" di komentar!",
        "hashtags": ["#getaranhantu", "#phantomvibration", "#faktaunik", "#kokbisa", "#tipshp", "#cetakinds", "#shorts"],
    },
    "sources": [{"short": s, "year": y, "full": f, "url": u, "claim": c, "scenes": scn} for s, y, f, u, c, scn in SOURCES],
    "scenes": S,
}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "manifest.json")
json.dump(manifest, open(out, "w"), ensure_ascii=False, indent=1)
print(f"OK {len(S)} shot -> projects/gt04/manifest.json")
