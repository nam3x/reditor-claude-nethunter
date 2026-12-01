import pytest
from stok import _https_only


def test_https_diterima():
    assert _https_only("https://pixabay.com/api/") == "https://pixabay.com/api/"


@pytest.mark.parametrize("url", ["file:///etc/passwd", "http://contoh.com", "ftp://x/y"])
def test_skema_lain_ditolak(url):
    with pytest.raises(SystemExit):
        _https_only(url)
