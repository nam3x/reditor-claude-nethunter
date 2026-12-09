"""Skill Hermes Agent di repo memenuhi pedoman production-ready (frontmatter, panjang, referensi, evals, tanpa rahasia)."""
import json
import os

import pytest

import skill_uji as s


@pytest.mark.parametrize("folder", s.daftar_skill(), ids=os.path.basename)
def test_skill_repo_lulus(folder):
    assert s.cek_skill(folder) == []


def _buat(tmp_path, desc="Desk singkat untuk uji.", ver="1.0.0", ref_disebut=True, kunci=False, evals=True):
    d = tmp_path / "contoh"
    (d / "references").mkdir(parents=True)
    (d / "references" / "a.md").write_text("isi")
    badan = "Baca references/a.md." if ref_disebut else "Tanpa rujukan."
    if kunci:
        badan += " sk-ant-" + "x" * 30
    (d / "SKILL.md").write_text(f"---\nname: contoh\ndescription: '{desc}'\nversion: {ver}\n---\n{badan}\n")
    if evals:
        (d / "evals").mkdir()
        k = [{"prompt": f"p{i}", "harus_memicu": i < 8} for i in range(12)]
        (d / "evals" / "pemicu.json").write_text(json.dumps({"kasus": k}))
    return str(d)


def test_skill_contoh_lulus(tmp_path):
    assert s.cek_skill(_buat(tmp_path)) == []


@pytest.mark.parametrize("kw,kata", [
    ({"desc": "x" * 1100}, "1024"),
    ({"ver": "baru"}, "semver"),
    ({"ref_disebut": False}, "tidak disebut"),
    ({"kunci": True}, "kunci API"),
    ({"evals": False}, "pemicu.json"),
])
def test_skill_cacat_terdeteksi(tmp_path, kw, kata):
    m = s.cek_skill(_buat(tmp_path, **kw))
    assert any(kata in x for x in m), m


def test_description_tanpa_kutip_dengan_titik_dua_ditolak(tmp_path):
    d = tmp_path / "contoh"
    d.mkdir()
    (d / "SKILL.md").write_text("---\nname: contoh\ndescription: pakai reditor: render\nversion: 1.0.0\n---\nisi\n")
    assert any("YAML" in x or "kutip" in x for x in s.cek_skill(str(d)))


def test_skill_dimuat_dari_stream_json():
    baris = [
        json.dumps({"type": "tool_call", "name": "skill_view", "arguments": {"name": "motion-graphics-by-nalarka"}}),
        json.dumps({"type": "message", "tool_calls": [{"function": {"name": "skill_view", "arguments": json.dumps({"name": "reditor-nethunter"})}}]}),
        json.dumps({"type": "tool_call", "name": "skill_view", "arguments": {"name": "reditor-nethunter"}}),
        "teks biasa",
    ]
    assert s.skill_dimuat(baris) == ["motion-graphics-by-nalarka", "reditor-nethunter"]


def test_skill_dimuat_dari_teks_polos():
    assert s.skill_dimuat(["  ┊ 📚 skill_view(name='motion-graphics-by-nalarka')"]) == ["motion-graphics-by-nalarka"]


def test_hasil_akhir_galat_login():
    baris = [json.dumps({"type": "result", "subtype": "success", "result": "Authentication error · not signed in"})]
    assert "Authentication" in s.hasil_akhir(baris)
