"""Tes Studio Film (kantor/studio_film.py): konfigurasi, placeholder, gerbang, dan alur dengan kru tiruan."""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SF = os.path.join(ROOT, "kantor", "studio_film.py")
CFG = json.load(open(os.path.join(ROOT, "kantor", "studio_film.json"), encoding="utf-8"))


def jalan(tmp_path, *args, ok=True):
    env = {**os.environ, "REDITOR_ROOT": str(tmp_path), "REDITOR_HERMES": str(tmp_path / "kru-tiruan")}
    p = subprocess.run([sys.executable, SF, *args], capture_output=True, text=True, env=env)
    if ok:
        assert p.returncode == 0, p.stderr
    return p


def test_konfigurasi_lengkap():
    ids = [t["id"] for t in CFG["tahap"]]
    assert len(ids) == len(set(ids))
    for t in CFG["tahap"]:
        assert t["jenis"] in ("ai", "otomatis", "gerbang")
        if t["jenis"] == "ai":
            assert t["combo"] in CFG["combo"] and t["keluaran"] and t["tugas"]
        if t["jenis"] == "otomatis":
            assert t.get("perintah")
    # naskah selesai -> studio berhenti menunggu VO (preferensi pengguna)
    assert ids.index("rekam-vo") == ids.index("naskah") + 1
    assert "BERHENTI" in CFG["tahap"][ids.index("naskah")]["tugas"]


def test_placeholder_tidak_merusak_variabel_shell(tmp_path, monkeypatch):
    monkeypatch.setenv("REDITOR_ROOT", str(tmp_path))
    sys.path.insert(0, os.path.join(ROOT, "kantor"))
    import importlib

    import studio_film
    importlib.reload(studio_film)
    hasil = studio_film.isi("node {root}/x.mjs --mode ${KOMPOSITOR_MODE:-cpu} {slug}", "uji-01")
    assert "${KOMPOSITOR_MODE:-cpu}" in hasil and "uji-01" in hasil and str(tmp_path) in hasil


def test_alur_gerbang_dengan_kru_tiruan(tmp_path):
    (tmp_path / "bin").mkdir()
    (tmp_path / "bin" / "reditor").write_text("#!/bin/sh\n")
    kru = tmp_path / "kru-tiruan"  # menulis file keluaran yang diminta prompt
    kru.write_text(
        "#!/usr/bin/env bash\n"
        "while [ $# -gt 0 ]; do [ \"$1\" = --query-file ] && P=$(cat \"$2\"); shift; done; set -- x \"$P\"\n"
        "fd=$(echo \"$2\" | grep -o 'Folder film: [^ ]*' | head -1 | cut -d' ' -f3)\n"
        "out=$(echo \"$2\" | grep 'Keluaran wajib' | sed 's/.*berhenti): //')\n"
        "IFS=',' read -ra F <<< \"$out\"; for f in \"${F[@]}\"; do f=$(echo $f | awk '{print $1}'); "
        "case \"$f\" in *.md|*.txt) echo isi > \"$fd/$f\";; esac; done\n")
    kru.chmod(0o755)
    jalan(tmp_path, "baru", "uji-01", "--topik", "tes")
    film = tmp_path / "studio" / "projects" / "uji-01"
    assert (film / "status-studio.json").exists() and (film / "referensi.txt").exists()
    jalan(tmp_path, "lanjut", "uji-01", "--jalankan")
    assert (film / "pitch.md").exists()
    assert jalan(tmp_path, "setujui", "uji-01", "pilih-ide", ok=False).returncode != 0  # pilihan-ide.txt belum ada
    (film / "pilihan-ide.txt").write_text("1")
    jalan(tmp_path, "setujui", "uji-01", "pilih-ide")
    jalan(tmp_path, "lanjut", "uji-01", "--jalankan")
    jalan(tmp_path, "lanjut", "uji-01", "--jalankan")
    st = json.load(open(film / "status-studio.json"))
    assert st["tahap"]["naskah"] == "selesai"
    out = jalan(tmp_path, "lanjut", "uji-01").stdout
    assert "rekam-vo" in out  # berhenti di gerbang VO
