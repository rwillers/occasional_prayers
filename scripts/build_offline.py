"""Pack the static site into a deterministic gzip stream for the service worker."""

import gzip
import hashlib
import json
import mimetypes
from pathlib import Path

SITE = Path("_build_pelican")


def build(site: Path) -> None:
    # A length-prefixed directory followed by contiguous file bytes lets the
    # worker serve Blob slices without creating thousands of Cache entries.
    directory = {}
    body = bytearray()
    for path in sorted(site.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(site)
        if relative.parts[0] not in {"css", "js", "images", "pagefind"} and (
            path.suffix != ".html" and path.name not in {"favicon.ico", "manifest.json"}
        ):
            continue
        data = path.read_bytes()
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        directory["/" + relative.as_posix()] = [len(body), len(data), mime]
        body.extend(data)

    for required in ("/index.html", "/offline.html", "/pagefind/pagefind-entry.json"):
        if required not in directory:
            raise ValueError(f"Missing {required}")
    header = json.dumps(directory, separators=(",", ":")).encode()
    raw = len(header).to_bytes(4, "big") + header + body
    package = gzip.compress(raw, compresslevel=6, mtime=0)
    metadata = {
        "version": hashlib.sha256(package).hexdigest(),
        "bytes": len(package),
        "expanded": len(raw),
    }
    (site / "library.bin").write_bytes(package)
    (site / "library.json").write_text(json.dumps(metadata) + "\n")


if __name__ == "__main__":
    build(SITE)
