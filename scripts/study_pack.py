"""Bundle the built offline lab with two reproducible cell experiments."""

from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
HTML = RELEASE / "EnergyStorageLab.html"
ARCHIVE = RELEASE / "EnergyStorageLab-study.zip"
CHECKSUMS = RELEASE / "SHA256SUMS.txt"


def main():
    if not HTML.is_file():
        raise SystemExit("Missing release/EnergyStorageLab.html. Run pnpm build first.")

    checker = ROOT / "examples/cell_lab.py"
    assets = {
        HTML.name: HTML,
        "README.md": ROOT / "docs/study-pack.md",
        "LICENSE": ROOT / "LICENSE",
        "cell_experiment.ipynb": ROOT / "examples/cell_experiment.ipynb",
        checker.name: checker,
    }
    # Stage on the same filesystem. A failed example must leave the build intact.
    with TemporaryDirectory(dir=RELEASE) as folder:
        stage = Path(folder)
        for rate in ("1", "2"):
            name = f"cell-{rate}C.csv"
            subprocess.run(
                [sys.executable, str(checker), "--rate", rate, "--write", name],
                cwd=stage, check=True,
            )
            assets[name] = stage / name

        bundle = stage / ARCHIVE.name
        with ZipFile(bundle, "w") as archive:
            for name, path in sorted(assets.items()):
                info = ZipInfo(f"EnergyStorageLab/{name}", (1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, path.read_bytes(), ZIP_DEFLATED, compresslevel=9)

        sums = stage / CHECKSUMS.name
        lines = [f"{sha256(p.read_bytes()).hexdigest()}  {p.name}\n" for p in (HTML, bundle)]
        sums.write_bytes("".join(lines).encode("ascii"))
        bundle.replace(ARCHIVE)
        sums.replace(CHECKSUMS)
    print(f"Created release/{ARCHIVE.name} and updated release/{CHECKSUMS.name}")


if __name__ == "__main__":
    main()
