"""Builds the upload archive from public/: dist/portfolio-3d.zip

Skips dot-folders and dot-files (tool state, .gitkeep placeholders), so the archive only carries what the site needs.
Entry names always use forward slashes, so Linux hosts extract them properly.

    py tools/build-zip.py                 -> dist/portfolio-3d.zip
    py tools/build-zip.py other.zip        -> any other destination
"""
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "public"
TARGET = ROOT / "dist" / "portfolio-3d.zip"


def site_files():
    for path in sorted(SOURCE.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(SOURCE)
        if any(part.startswith(".") for part in relative.parts):
            continue
        yield path, relative


def main():
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else TARGET
    files = list(site_files())
    if not files:
        sys.exit(f"Nothing to pack in {SOURCE}")
    target.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for path, relative in files:
            archive.write(path, relative.as_posix())
    total = sum(path.stat().st_size for path, _ in files)
    print(f"{target}: {len(files)} files, {total / 1048576:.1f} MB unzipped")


if __name__ == "__main__":
    main()
