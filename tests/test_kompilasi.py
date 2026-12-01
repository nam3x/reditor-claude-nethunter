"""Uji asap: semua skrip Python & shell lolos cek sintaks, JSON proyek valid."""
import glob
import json
import os
import py_compile
import shutil
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = [p for p in glob.glob(os.path.join(ROOT, "**", "*.py"), recursive=True) if "node_modules" not in p]
SH = glob.glob(os.path.join(ROOT, "**", "*.sh"), recursive=True) + [os.path.join(ROOT, "bin", "reditor")]
JS = [p for p in glob.glob(os.path.join(ROOT, "**", "*.json"), recursive=True) if "node_modules" not in p]


@pytest.mark.parametrize("path", PY, ids=lambda p: os.path.relpath(p, ROOT))
def test_python_kompilasi(path):
    py_compile.compile(path, doraise=True)


@pytest.mark.skipif(not shutil.which("bash"), reason="bash tidak ada")
@pytest.mark.parametrize("path", SH, ids=lambda p: os.path.relpath(p, ROOT))
def test_shell_sintaks(path):
    subprocess.run(["bash", "-n", path], check=True)


@pytest.mark.parametrize("path", JS, ids=lambda p: os.path.relpath(p, ROOT))
def test_json_valid(path):
    with open(path, encoding="utf-8") as f:
        json.load(f)
