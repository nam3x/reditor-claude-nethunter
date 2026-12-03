import json
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "cadangan"))
import groq_cadangan as g  # noqa: E402
import pemakaian as pm  # noqa: E402


@pytest.fixture(autouse=True)
def _meter_sementara(tmp_path, monkeypatch):
    """Jangan menulis ke .reditor-work/pemakaian.jsonl yang asli selama tes."""
    monkeypatch.setattr(pm, "METER", pm.Meter(str(tmp_path / "pemakaian.jsonl")))


def test_parse_sse_gabung_potongan():
    baris = [
        b'data: {"choices":[{"delta":{"role":"assistant"}}]}',
        b"",
        b'data: {"choices":[{"delta":{"content":"Halo "}}]}',
        b": keep-alive",
        b'data: {"choices":[{"delta":{"content":"Cetakinds"}}]}',
        b"data: [DONE]",
        b'data: {"choices":[{"delta":{"content":"tidak ikut"}}]}',
    ]
    assert "".join(g.parse_sse(baris)) == "Halo Cetakinds"


def test_kunci_dari_file(tmp_path, monkeypatch):
    f = tmp_path / "keys"
    f.write_text("# komentar\nPIXABAY_KEY=abc\nGROQ_KEY='gsk_123'\n")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(g, "KEYS_FILE", str(f))
    assert g.baca_kunci() == "gsk_123"


def test_kunci_env_didahulukan(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "gsk_env")
    assert g.baca_kunci() == "gsk_env"


def test_tanpa_kunci_keluar(tmp_path, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(g, "KEYS_FILE", str(tmp_path / "tidak-ada"))
    with pytest.raises(SystemExit):
        g.baca_kunci()


@pytest.mark.parametrize("agen", sorted(g.AGEN))
def test_peran_agen_dari_tim_agen(agen):
    sp = g.system_prompt(agen)
    assert "Aturan bersama" in sp and f"agen {g.AGEN[agen]}" in sp
    assert len(sp) > len(g.DASAR) + 200  # bagian peran benar-benar terambil


def test_naskah_bawa_aturan_berhenti():
    assert "Berhenti" in g.system_prompt("naskah")


# --- reditor riset ---------------------------------------------------------
import groq_riset as gr  # noqa: E402

CONTOH = """## Ringkasan
Harga kertas naik karena pulp.【1†L2-L4】

## Temuan
- Harga pulp naik 12% [sumber: https://contoh.id/pulp-2026].
- Impor turun [sumber: https://bps.go.id/a?b=1]

## Belum pasti
-

## Prompt untuk Claude
```text
Agen Ide: buat 5 ide video harga kertas.
```
"""


def test_slugify():
    assert gr.slugify("Ide video: Harga Kertas NAIK!") == "ide-video-harga-kertas-naik"
    assert gr.slugify("!!!") == "riset"


def test_kumpulkan_url_unik_dan_bersih():
    alat = [{"type": "browser_search", "output": "lihat https://bps.go.id/a?b=1 dan https://x.org/y."}]
    urls = gr.kumpulkan_url(CONTOH, alat)
    assert urls == ["https://contoh.id/pulp-2026", "https://bps.go.id/a?b=1", "https://x.org/y"]


def test_ambil_prompt_dari_blok_kode():
    assert gr.ambil_prompt(CONTOH) == "Agen Ide: buat 5 ide video harga kertas."


def test_tanda_kutip_groq_dibuang():
    assert "【" not in gr.CITE_RE.sub("", CONTOH)


def test_bungkus_prompt_wajib_verifikasi():
    p = gr.bungkus_prompt("Agen Ide: buat ide.", "naskah/riset/x.md", "ide")
    assert "naskah/riset/x.md" in p and "BELUM DIVERIFIKASI" in p and "buka URL" in p
    assert "agen Ide" in p and p.rstrip().endswith("Agen Ide: buat ide.")


def test_kirim_slug_tidak_ada(tmp_path, monkeypatch):
    monkeypatch.setattr(gr, "RISET_DIR", str(tmp_path))
    with pytest.raises(SystemExit):
        gr.cari_slug("tidak-ada")


def test_riset_ujung_ke_ujung_tanpa_jaringan(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(gr, "RISET_DIR", str(tmp_path))
    monkeypatch.setenv("GROQ_API_KEY", "gsk_x")
    monkeypatch.setattr(gr, "panggil_groq", lambda *a, **k: (CONTOH, [{"output": "https://x.org/y"}], {"total_tokens": 9}))
    gr.main(["harga kertas naik", "--agen", "ide", "--slug", "kertas"])
    md = (tmp_path / "kertas.md").read_text()
    assert "BELUM DIVERIFIKASI" in md and "- https://x.org/y" in md and "【" not in md
    assert "Agen Ide: buat 5 ide" in (tmp_path / "kertas.prompt.txt").read_text()
    gr.main(["kirim", "kertas", "--cetak"])
    assert "naskah/riset/kertas.md" not in capsys.readouterr().err


# --- reditor duet ----------------------------------------------------------
import stat  # noqa: E402

import duet  # noqa: E402


def test_deteksi_kuota():
    assert duet.kena_kuota("Claude AI usage limit reached|1764750000")
    assert duet.kena_kuota("5-hour limit reached ∙ resets 3pm")
    assert not duet.kena_kuota("Naskah selesai, tunggu VO.")


def _claude_palsu(tmp_path, monkeypatch, baris, kode=0):
    f = tmp_path / "claude"
    isi = "\n".join(baris)
    f.write_text(f"#!/bin/sh\ncat <<'JSON'\n{isi}\nJSON\nexit {kode}\n")
    f.chmod(f.stat().st_mode | stat.S_IEXEC)
    monkeypatch.setattr(duet, "CLAUDE_BIN", str(f))
    monkeypatch.setattr(duet, "SESSION_FILE", str(tmp_path / "sesi"))


def test_claude_ok_dan_sesi_tersimpan(tmp_path, monkeypatch):
    _claude_palsu(tmp_path, monkeypatch, [
        '{"type":"system","subtype":"init","session_id":"s-123"}',
        '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{"file_path":"naskah/riset/x.md"}}]}}',
        '{"type":"assistant","message":{"content":[{"type":"text","text":"Naskah selesai."}]}}',
        '{"type":"result","subtype":"success","is_error":false,"duration_ms":4000,"result":"Naskah selesai.","session_id":"s-123"}',
    ])
    assert duet.jalankan_claude("tes", "auto") == ("ok", "Naskah selesai.")
    assert duet.baca_sesi() == "s-123"


def test_claude_kuota_habis(tmp_path, monkeypatch):
    _claude_palsu(tmp_path, monkeypatch, [
        '{"type":"result","subtype":"success","is_error":true,"result":"Claude AI usage limit reached|1764750000"}',
    ], kode=1)
    status, _ = duet.jalankan_claude("tes", "auto")
    assert status == "kuota"


def test_claude_tidak_terpasang(tmp_path, monkeypatch):
    monkeypatch.setattr(duet, "CLAUDE_BIN", str(tmp_path / "tidak-ada"))
    assert duet.jalankan_claude("tes", "auto")[0] == "gagal"


# --- ketahanan galat Groq --------------------------------------------------
import io  # noqa: E402
import urllib.error  # noqa: E402


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def _galat400(pesan):
    body = json.dumps({"error": {"message": pesan, "code": "tool_use_failed"}}).encode()
    return urllib.error.HTTPError("u", 400, "Bad Request", {}, io.BytesIO(body))


def _urlopen_berurutan(monkeypatch, hasil):
    dikirim = []

    def palsu(req, timeout=None):
        dikirim.append(json.loads(req.data))
        h = hasil.pop(0)
        if isinstance(h, Exception):
            raise h
        return _Resp(json.dumps(h).encode())
    monkeypatch.setattr(gr.urllib.request, "urlopen", palsu)
    return dikirim


OK = {"choices": [{"message": {"content": CONTOH, "executed_tools": []}}]}


def test_parsing_failed_diulang_lalu_berhasil(monkeypatch):
    dikirim = _urlopen_berurutan(monkeypatch, [
        _galat400("Parsing failed. The model generated output that could not be parsed."),
        _galat400("Tool choice is required, but model did not call a tool"), OK])
    konten, _, _ = gr.panggil_groq("k", "help", None, "m", "low", catat=lambda *_: None)
    assert "Harga kertas" in konten
    assert [d.get("tool_choice") for d in dikirim] == ["required", "auto", "auto"]


def test_semua_gagal_jatuh_ke_tanpa_web(monkeypatch):
    dikirim = _urlopen_berurutan(monkeypatch, [_galat400("Parsing failed.") for _ in range(3)] + [OK])
    konten, _, _ = gr.panggil_groq("k", "x", None, "m", "low", catat=lambda *_: None)
    assert "tools" not in dikirim[-1] and "BELUM BERSUMBER" in konten


def test_galat_lain_langsung_berhenti(monkeypatch):
    _urlopen_berurutan(monkeypatch, [urllib.error.HTTPError("u", 401, "x", {}, io.BytesIO(b'{"error":{"message":"Invalid API Key"}}'))])
    with pytest.raises(SystemExit):
        gr.panggil_groq("k", "x", None, "m", "low", catat=lambda *_: None)


# --- briefing Claude sebelum riset -------------------------------------------
def test_briefing_ok_dipakai_groq(tmp_path, monkeypatch):
    _claude_palsu(tmp_path, monkeypatch, [
        '{"type":"system","session_id":"s-9"}',
        '{"type":"assistant","message":{"content":[{"type":"text","text":"**Tujuan:** cari sebab harga kertas"}]}}',
        '{"type":"result","subtype":"success","is_error":false,"result":"**Tujuan:** cari sebab harga kertas","session_id":"s-9"}',
    ])
    brief, asal = duet.briefing({"agen": "ide"}, "harga kertas")
    assert asal == "Claude" and brief.startswith("**Tujuan:**")


def test_briefing_kuota_pakai_data_channel(tmp_path, monkeypatch):
    _claude_palsu(tmp_path, monkeypatch, ['{"type":"result","is_error":true,"result":"usage limit reached"}'], kode=1)
    root = tmp_path / "root"
    (root / "kantor").mkdir(parents=True)
    (root / "kantor" / "yt-channel-brief.md").write_text("Judul 'kok bisa' menang.")
    (root / "kantor" / "laporan.json").write_text('{"kepala":{"arahan":["Shorts 60 dtk"]}}')
    monkeypatch.setattr(duet.gc, "ROOT", str(root))
    brief, asal = duet.briefing({"agen": None}, "harga kertas")
    assert "tanpa briefing" in asal and "kok bisa" in brief and "1. Shorts 60 dtk" in brief


def test_brief_masuk_ke_groq_dan_file(tmp_path, monkeypatch):
    monkeypatch.setattr(gr, "RISET_DIR", str(tmp_path))
    dikirim = _urlopen_berurutan(monkeypatch, [OK])
    r = gr.buat_riset("k", "harga kertas", "ide", "m", "low", slug="kertas",
                      brief="## Judul nakal\n**Tujuan:** X", asal_brief="Claude")
    assert "BRIEF RISET" in dikirim[0]["messages"][0]["content"] and "**Tujuan:** X" in dikirim[0]["messages"][0]["content"]
    md = open(r["md"]).read()
    assert "## Brief riset (Claude)" in md and "### Judul nakal" in md and "\n## Judul nakal" not in md
    assert gr.bagian(r["konten"], "Ringkasan")  # struktur jawaban Groq tetap terbaca


# --- /diskusi ----------------------------------------------------------------
import diskusi as dk  # noqa: E402

PENUTUP = """**Kesimpulan:** Sudut pulp kuat.
**Ide terpilih:**
1. Kenapa kertas mahal — rantai pulp
**Perlu dicek:** angka 12%
**Pelajaran:**
- Sudut rantai pasok menang
- Groq pakai angka tanpa URL"""


def test_ambil_label():
    assert dk.ambil_label(PENUTUP, "Perlu dicek") == "angka 12%"
    assert dk.ambil_label(PENUTUP, "Ide terpilih").startswith("1. Kenapa")


def test_pelajaran_ditambah_dan_dipangkas(tmp_path, monkeypatch):
    monkeypatch.setattr(dk, "PELAJARAN", str(tmp_path / "p.md"))
    assert dk.simpan_pelajaran("kertas", PENUTUP) == 2
    assert dk.simpan_pelajaran("tinta", PENUTUP.replace("rantai pasok", "harga tinta")) == 2
    isi = (tmp_path / "p.md").read_text()
    assert isi.count("# Pelajaran bersama") == 1 and "· kertas" in isi and "· tinta" in isi
    monkeypatch.setattr(dk, "PELAJARAN_MAKS", 120)
    dk.simpan_pelajaran("baru", PENUTUP)
    isi = (tmp_path / "p.md").read_text()
    assert "· baru" in isi and "· kertas" not in isi and isi.startswith("# Pelajaran bersama")
    assert dk.simpan_pelajaran("kosong", "**Pelajaran:** tidak ada butir") == 0


def _siapkan_diskusi(tmp_path, monkeypatch, masukan):
    monkeypatch.setattr(dk, "DISKUSI_DIR", str(tmp_path / "d"))
    monkeypatch.setattr(dk, "PELAJARAN", str(tmp_path / "p.md"))
    monkeypatch.setattr(dk.gr, "groq_web", lambda *a, **k: ("Ide: rantai pulp [sumber: https://x.id/a]", [], {}, True))
    jawaban = iter(masukan)
    monkeypatch.setattr("builtins.input", lambda *_: next(jawaban))


def test_diskusi_lengkap(tmp_path, monkeypatch):
    _siapkan_diskusi(tmp_path, monkeypatch, ["Fokus ke UMKM", ""])
    panggilan = []

    def claude(prompt, mode, ekstra, label, tampil, **k):
        panggilan.append(prompt)
        return ("ok", PENUTUP) if "PENUTUP" in prompt else ("ok", "Angka 12% perlu sumber resmi.")
    dk.diskusi("k", {"model": "m", "effort": "low", "agen": None}, "2 harga kertas", claude, lambda *a: None)
    assert len(panggilan) == 3 and "--allowedTools" in dk.ALAT_BACA
    assert "PENGGUNA: Fokus ke UMKM" in panggilan[1]  # selaan pengguna sampai ke Claude
    md = (tmp_path / "d" / "harga-kertas.md").read_text()
    assert md.count("## Groq") == 2 and "## Pengguna" in md and "## Penutup (Claude)" in md
    assert "· harga kertas" in (tmp_path / "p.md").read_text()


def test_diskusi_kuota_penutup_groq(tmp_path, monkeypatch):
    _siapkan_diskusi(tmp_path, monkeypatch, [])
    dk.diskusi("k", {"model": "m", "effort": "low", "agen": None}, "harga kertas",
               lambda *a, **k: ("kuota", "usage limit reached"), lambda *a: None)
    md = (tmp_path / "d" / "harga-kertas.md").read_text()
    assert "## Penutup (CADANGAN Groq)" in md
    assert not (tmp_path / "p.md").exists()  # pelajaran hanya dari penutup Claude


# --- operator Groq (perintah kecil) ----------------------------------------
import operator_groq as og  # noqa: E402


@pytest.mark.parametrize("args,hasil", [
    (["stick", "still", "hp128"], (["stick", "still", "hp128"], True, False)),
    (["stick", "still", "hp128", "30", "90"], (["stick", "still", "hp128", "30", "90"], True, False)),
    (["produksi", "hp128", "--paksa"], (["produksi", "hp128", "--paksa"], True, True)),
    (["produksi", "hp128", "--sampai=render"], (["produksi", "hp128", "--sampai=render"], True, True)),
    (["lapor", "--lihat"], (["lapor", "--lihat"], False, False)),
    (["doctor"], (["doctor"], False, False)),
])
def test_daftar_putih_diterima(args, hasil):
    assert og.validasi_args(args) == hasil


@pytest.mark.parametrize("args", [
    ["setup"], ["clean", "--semua"], ["stick", "new", "x"], ["produksi"], ["produksi", "../etc"],
    ["produksi", "hp128;rm -rf /"], ["produksi", "hp128", "--sampai=semua"], ["stick", "render", "hp128", "final"],
    ["lapor", "kepala", "x"], [], "doctor",
])
def test_daftar_putih_ditolak(args):
    with pytest.raises(og.Ditolak):
        og.validasi_args(args)


def test_path_aman(tmp_path, monkeypatch):
    (tmp_path / "studio" / "projects" / "a").mkdir(parents=True)
    (tmp_path / "studio" / "projects" / "a" / "manifest.json").write_text("{}")
    monkeypatch.setattr(og, "ROOT", str(tmp_path))
    assert og.path_aman("studio/projects/a/manifest.json").endswith("manifest.json")
    assert og.path_aman("studio/projects", folder=True)
    for buruk in ["../etc/passwd", "/etc/passwd", "bin/reditor", ".git/config", "studio/projects/../../x"]:
        with pytest.raises(og.Ditolak):
            og.path_aman(buruk)


def _op(tmp_path, monkeypatch, jawaban):
    d = tmp_path / "studio" / "projects" / "hp128"
    d.mkdir(parents=True)
    (d / "manifest.json").write_text(json.dumps({"musicVolume": 0.14, "style": {"caption": "poppins", "x": {"y": 1}},
                                                 "scenes": [{"text": "a"}]}))
    monkeypatch.setattr(og, "ROOT", str(tmp_path))
    j = iter(jawaban)
    return og.Operator("k", "m", tanya=lambda *_: next(j), keluaran=lambda *a: None), d / "manifest.json"


def test_ubah_manifest(tmp_path, monkeypatch):
    op, mf = _op(tmp_path, monkeypatch, ["y", "y", "n"])
    assert op.ubah_manifest("hp128", "musicVolume", "0.1").startswith("OK")
    assert op.ubah_manifest("hp128", "scenes.0.text", '"halo"').startswith("OK")
    assert json.loads(mf.read_text())["scenes"][0]["text"] == "halo" and (mf.parent / "manifest.json.bak").exists()
    assert "DITOLAK" in op.ubah_manifest("hp128", "style.caption", '"lora"')  # pengguna menjawab n
    assert "tidak ada" in op.ubah_manifest("hp128", "kunciBaru", "1")
    with pytest.raises(og.Ditolak):
        op.ubah_manifest("hp128", "style.x", "2")  # objek: tugas Claude
    with pytest.raises(og.Ditolak):
        op.ubah_manifest("hp128", "musicVolume", "[1,2]")


def test_operator_loop_alat_lalu_jawab(tmp_path, monkeypatch):
    op, _ = _op(tmp_path, monkeypatch, [])
    langkah = iter([
        {"tool_calls": [{"id": "1", "function": {"name": "daftar_folder", "arguments": '{"path":"studio/projects"}'}}]},
        {"tool_calls": [{"id": "2", "function": {"name": "jalankan_reditor", "arguments": '{"args":["setup"]}'}}]},
        {"content": "Proyek: hp128. 'setup' tidak diizinkan."},
    ])
    terkirim = []
    monkeypatch.setattr(op, "panggil", lambda pesan: (terkirim.append([m.get("content") for m in pesan]), next(langkah))[1])
    assert op.kerjakan("proyek apa saja?").startswith("Proyek: hp128")
    assert "hp128/" in terkirim[1][-1] and "DITOLAK" in terkirim[2][-1]


def test_aksi_pengubah_butuh_konfirmasi(tmp_path, monkeypatch):
    op, _ = _op(tmp_path, monkeypatch, ["n"])
    monkeypatch.setattr(og.subprocess, "run", lambda *a, **k: pytest.fail("tidak boleh jalan tanpa y"))
    assert "DITOLAK" in op.jalankan_reditor(["stick", "build", "hp128"])



# --- pemakaian & hemat -----------------------------------------------------
def test_meter_claude_dan_groq(tmp_path):
    m = pm.Meter(str(tmp_path / "p.jsonl"))
    m.catat(pm.dari_claude("briefing", {"duration_ms": 3000, "usage": {"input_tokens": 1200, "cache_read_input_tokens": 300,
                                                                      "output_tokens": 200}}, "ok"))
    m.catat(pm.dari_claude("eksekusi", {"duration_ms": 9000, "usage": {"input_tokens": 70000, "output_tokens": 900},
                                        "total_cost_usd": 0.21}, "ok"))
    m.catat(pm.dari_groq("riset", {"prompt_tokens": 900, "completion_tokens": 400}, 2.0))
    r = m.ringkasan()
    assert "claude/eksekusi" in r and "groq/riset" in r and "Claude 2× · Groq 1×" in r and "$0.210" in r
    assert "/baru" in r  # sesi utama besar -> saran
    assert len((tmp_path / "p.jsonl").read_text().splitlines()) == 3


def test_briefing_pakai_sesi_baru_dan_model_ringan(tmp_path, monkeypatch):
    log = tmp_path / "argv"
    f = tmp_path / "claude"
    f.write_text(f'#!/bin/sh\necho "$@" > {log}\n'
                 'echo \'{"type":"result","subtype":"success","is_error":false,"result":"**Tujuan:** x",'
                 '"usage":{"input_tokens":500,"output_tokens":50}}\'\n')
    f.chmod(0o755)
    monkeypatch.setattr(duet, "CLAUDE_BIN", str(f))
    monkeypatch.setattr(duet, "SESSION_FILE", str(tmp_path / "sesi"))
    duet.tulis_sesi("sesi-utama-besar")
    brief, asal = duet.briefing({"agen": None, "ringan": "haiku"}, "kertas")
    argv = log.read_text()
    assert asal == "Claude" and "--model haiku" in argv and "--resume" not in argv
    assert duet.baca_sesi() == "sesi-utama-besar"  # sesi utama tidak tersentuh
    assert pm.METER.sesi[-1]["jenis"] == "briefing" and pm.METER.sesi[-1]["masuk"] == 500


def test_model_ringan_gagal_diulang_model_bawaan(tmp_path, monkeypatch):
    f = tmp_path / "claude"
    f.write_text('#!/bin/sh\ncase "$*" in *--model*) echo "invalid model" >&2; exit 1;; esac\n'
                 'echo \'{"type":"result","subtype":"success","is_error":false,"result":"ok"}\'\n')
    f.chmod(0o755)
    monkeypatch.setattr(duet, "CLAUDE_BIN", str(f))
    monkeypatch.setattr(duet, "SESSION_FILE", str(tmp_path / "sesi"))
    assert duet.jalankan_claude("x", "default", sesi="baru", model="haiku") == ("ok", "ok")


def test_usage_dari_stream_groq():
    u = {}
    baris = [b'data: {"choices":[{"delta":{"content":"hai"}}]}',
             b'data: {"choices":[{"delta":{}}],"x_groq":{"usage":{"prompt_tokens":10,"completion_tokens":3}}}',
             b"data: [DONE]"]
    assert "".join(g.parse_sse(baris, u)) == "hai" and u["completion_tokens"] == 3
