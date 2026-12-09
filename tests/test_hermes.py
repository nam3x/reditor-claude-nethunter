"""Adaptor Hermes (kantor/hermes.py), CLI agen, dan server aplikasi Android dengan Hermes tiruan."""
import json
import os
import subprocess
import sys
import time
import urllib.request

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "kantor"))
import hermes  # noqa: E402

TIRUAN = r"""#!/usr/bin/env python3
import json, sys, time
a = sys.argv[1:]
open(sys.argv[0] + ".argv", "a").write(json.dumps(a) + "\n")
if "--version" in a:
    print("Hermes Agent v0.21.4"); sys.exit(0)
if a[:2] == ["config", "get"]:
    print("combo-gratis"); sys.exit(0)
q = a[a.index("-q") + 1] if "-q" in a else ""
if "LAMBAT" in q:
    time.sleep(30)
if "--format" in a:
    print(json.dumps({"type": "session", "session_id": "20261209_101010_abcd12"}), flush=True)
    print(json.dumps({"type": "tool_call", "name": "terminal", "arguments": {"command": "ls"}}), flush=True)
    for k in ["Halo", ", ini ", "Hermes."]:
        print(json.dumps({"type": "delta", "text": k}), flush=True)
    print(json.dumps({"type": "result", "text": "Halo, ini Hermes."}), flush=True)
else:
    print("jawaban polos"); print("session_id: 20261209_101010_abcd12", file=sys.stderr)
"""


@pytest.fixture
def tiruan(tmp_path, monkeypatch):
    p = tmp_path / "hermes"
    p.write_text(TIRUAN)
    p.chmod(0o755)
    monkeypatch.setenv("REDITOR_HERMES", str(p))
    return p


def test_perintah_menyusun_argv(tiruan):
    cmd = hermes.perintah("hai", skill="reditor-nethunter", model="combo-bayar", sesi="s1", max_turns=3,
                          format_json=True, gambar="a.png")
    assert cmd[0] == str(tiruan) and cmd[1] == "chat"
    for x in (["-Q"], ["-s", "reditor-nethunter"], ["-m", "combo-bayar"], ["--resume", "s1"], ["--max-turns", "3"],
              ["--image", "a.png"], ["--format", "stream-json"], ["--source", "tool"]):
        i = cmd.index(x[0])
        assert cmd[i:i + len(x)] == x
    assert cmd[-2:] == ["-q", "hai"]
    assert "--source" not in hermes.perintah("x", diam=False)
    assert "--continue" in hermes.perintah("x", lanjut=True) and "-q" not in hermes.perintah()


def test_id_sesi_dan_bersihkan():
    t = "jawaban\nsession_id: 20261209_101010_abcd12\n"
    assert hermes.id_sesi(t) == "20261209_101010_abcd12"
    assert hermes.bersihkan(t) == "jawaban"
    assert hermes.id_sesi("tanpa sesi") is None


def test_urai_dan_rakit_tanpa_dobel():
    baris = [json.dumps({"type": "delta", "text": "Ha"}), json.dumps({"type": "delta", "text": "lo"}),
             json.dumps({"type": "tool_call", "function": {"name": "web_search", "arguments": '{"query": "indomie"}'}}),
             json.dumps({"type": "result", "text": "Halo"}), "baris polos"]
    r = hermes.Rakit()
    alir = []
    for b in baris:
        for ev in hermes.urai_baris(b)[0]:
            k = r.tambah(ev)
            if k:
                alir.append(k)
    assert r.teks.startswith("Halo") and r.teks.count("Halo") == 1 and "baris polos" in r.teks
    assert r.alat == ["web_search: indomie"] and r.selesai
    assert "".join(e["text"] for e in alir if e["kind"] == "delta") == r.teks


def test_jalankan_dan_tanya(tiruan):
    kode, out = hermes.jalankan("halo")
    assert kode == 0 and "jawaban polos" in out
    p = subprocess.run([sys.executable, os.path.join(ROOT, "kantor", "agen.py"), "tanya", "halo"], capture_output=True,
                       text=True, env={**os.environ, "REDITOR_HERMES": str(tiruan)})
    assert p.returncode == 0 and p.stdout.strip() == "jawaban polos"
    argv = json.loads(open(str(tiruan) + ".argv").read().splitlines()[-1])
    assert "-s" in argv and "reditor-nethunter" in argv


def test_tanpa_hermes(monkeypatch, tmp_path):
    monkeypatch.setenv("REDITOR_HERMES", str(tmp_path / "tidak-ada"))
    with pytest.raises(hermes.HermesTidakAda):
        hermes.jalankan("x")


# ------------------------------------------------------------------ server aplikasi Android
@pytest.fixture
def server(tiruan, tmp_path, monkeypatch):
    monkeypatch.setenv("REDITOR_ROOT", str(tmp_path))
    import importlib

    import app_server
    importlib.reload(app_server)
    srv = app_server.buat_server("127.0.0.1", 0)
    import threading
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield app_server, f"http://127.0.0.1:{srv.server_address[1]}", srv.token
    srv.shutdown()


def api(base, tok, metode, path, badan=None):
    req = urllib.request.Request(base + path, method=metode, data=json.dumps(badan).encode() if badan is not None else None,
                                 headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read())


def tunggu_selesai(base, tok, rid, batas=20):
    """Polling seperti aplikasi: lanjut dari event terakhir sampai run selesai."""
    evs, akhir = [], time.time() + batas
    while time.time() < akhir:
        p = api(base, tok, "GET", f"/api/run/{rid}?dari={len(evs)}&tunggu=1")
        evs += p["events"]
        if p["selesai"]:
            return evs
    raise AssertionError("run tidak selesai")


def test_server_butuh_token(server):
    _, base, _ = server
    assert json.loads(urllib.request.urlopen(base + "/api/ping").read())["ok"]
    with pytest.raises(urllib.error.HTTPError) as e:
        urllib.request.urlopen(base + "/api/percakapan")
    assert e.value.code == 401
    with pytest.raises(urllib.error.HTTPError):
        api(base, "salah", "GET", "/api/percakapan")


def test_server_alur_chat(server):
    mod, base, tok = server
    st = api(base, tok, "GET", "/api/status")
    assert st["hermes"] and "v0.21.4" in st["hermes_versi"]
    c = api(base, tok, "POST", "/api/percakapan", {})
    rid = api(base, tok, "POST", f"/api/percakapan/{c['id']}/kirim", {"teks": "Halo Hermes, apa kabar?",
                                                                      "model": "combo-bayar"})["run"]
    # SSE
    with urllib.request.urlopen(urllib.request.Request(base + f"/api/run/{rid}/sse",
                                                       headers={"Authorization": "Bearer " + tok}), timeout=15) as r:
        evs = [json.loads(b[5:]) for b in r.read().decode().splitlines() if b.startswith("data:")]
    kinds = [e["kind"] for e in evs]
    assert kinds[0] == "tool" and kinds[-1] == "selesai"
    assert "".join(e["text"] for e in evs if e["kind"] == "delta") == "Halo, ini Hermes."
    for _ in range(50):
        isi = api(base, tok, "GET", f"/api/percakapan/{c['id']}")
        if len(isi["pesan"]) == 2:
            break
        time.sleep(0.05)
    assert isi["judul"] == "Halo Hermes, apa kabar?" and isi["sesi"] == "20261209_101010_abcd12"
    assert isi["pesan"][1] == {**isi["pesan"][1], "peran": "hermes", "teks": "Halo, ini Hermes.", "alat": ["terminal: ls"]}
    # pesan kedua melanjutkan sesi Hermes
    rid2 = api(base, tok, "POST", f"/api/percakapan/{c['id']}/kirim", {"teks": "lanjut"})["run"]
    tunggu_selesai(base, tok, rid2)
    argv = [json.loads(x) for x in open(os.environ["REDITOR_HERMES"] + ".argv").read().splitlines()]
    chat = [x for x in argv if x and x[0] == "chat"]
    assert "--resume" not in chat[0] and chat[1][chat[1].index("--resume") + 1] == "20261209_101010_abcd12"
    assert chat[0][chat[0].index("-m") + 1] == "combo-bayar" and "-m" not in chat[1]
    lst = api(base, tok, "GET", "/api/percakapan")["percakapan"]
    assert lst[0]["id"] == c["id"] and lst[0]["jumlah"] == 4
    api(base, tok, "PATCH", f"/api/percakapan/{c['id']}", {"judul": "Judul baru"})
    assert api(base, tok, "GET", f"/api/percakapan/{c['id']}")["judul"] == "Judul baru"
    api(base, tok, "DELETE", f"/api/percakapan/{c['id']}")
    assert api(base, tok, "GET", "/api/percakapan")["percakapan"] == []


def test_server_stop_dan_validasi(server):
    _, base, tok = server
    c = api(base, tok, "POST", "/api/percakapan", {})
    with pytest.raises(urllib.error.HTTPError) as e:
        api(base, tok, "POST", f"/api/percakapan/{c['id']}/kirim", {"teks": "  "})
    assert e.value.code == 400
    with pytest.raises(urllib.error.HTTPError) as e:
        api(base, tok, "GET", "/api/percakapan/../../etc")
    assert e.value.code == 404
    rid = api(base, tok, "POST", f"/api/percakapan/{c['id']}/kirim", {"teks": "LAMBAT"})["run"]
    with pytest.raises(urllib.error.HTTPError) as e:   # satu jawaban per percakapan
        api(base, tok, "POST", f"/api/percakapan/{c['id']}/kirim", {"teks": "lagi"})
    assert e.value.code == 400
    assert api(base, tok, "POST", f"/api/run/{rid}/stop")["ok"]
    evs = tunggu_selesai(base, tok, rid)
    assert evs[-1]["text"] == "dihentikan"


# ------------------------------------------------------------------ skrip masuk chroot aplikasi Android
SKRIP = os.path.join(ROOT, "android", "app", "src", "main", "assets", "masuk-chroot.sh")


def test_skrip_chroot_tidak_mengubah_mount_global():
    isi = open(SKRIP).read()
    assert subprocess.run(["sh", "-n", SKRIP]).returncode == 0
    # mount hanya boleh di dalam blok SIAPKAN, yang dijalankan lewat `unshare -m` (namespace privat)
    blok = isi[isi.index("SIAPKAN='"):isi.index("'\"$MASUK\"")]
    luar = isi.replace(blok, "")
    kode_luar = [b for b in luar.splitlines() if b.strip() and not b.strip().startswith("#")]
    assert not [b for b in kode_luar if "mount " in b], kode_luar
    kode = "\n".join(b for b in isi.splitlines() if not b.strip().startswith("#"))
    assert "devpts" not in kode and "tmpfs" not in kode and "--mount-master" not in kode
    assert "make-rprivate" in isi and "-m sh -c \"$SIAPKAN\"" in isi


@pytest.mark.skipif(os.geteuid() != 0, reason="butuh root untuk chroot")
def test_skrip_chroot_memakai_chroot_yang_sudah_siap():
    p = subprocess.run(["sh", SKRIP], capture_output=True, text=True,
                       env={**os.environ, "K": "/", "CMD": "echo halo-$HOME; exit 7"})
    assert p.returncode == 7 and "halo-/root" in p.stdout
    p = subprocess.run(["sh", SKRIP], capture_output=True, text=True, env={**os.environ, "K": "/tidak-ada", "CMD": "x"})
    assert p.returncode == 90
