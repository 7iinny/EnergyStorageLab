"""Bundle the built offline lab with two reproducible cell experiments."""

from hashlib import sha256
import json
from pathlib import Path
import posixpath
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
HTML = RELEASE / "EnergyStorageLab.html"
ARCHIVE = RELEASE / "EnergyStorageLab-study.zip"
CHECKSUMS = RELEASE / "SHA256SUMS.txt"


def stage_lessons(stage, assets):
    """Adapt the repository layout to the flat notebook and script in the ZIP."""
    notebook = ROOT / "examples/cell_experiment.ipynb"
    source = notebook.read_text(encoding="utf-8")
    local = source.replace("](../docs/cell.md)", "](docs/cell.md)")
    if local == source:
        raise ValueError("Missing notebook link to the cell lesson")
    cells = json.loads(local)["cells"]
    assets[notebook.name] = stage / notebook.name
    assets[notebook.name].write_bytes(local.encode("utf-8"))

    guide = (ROOT / "docs/cell.md").read_text(encoding="utf-8")
    guide = (guide.replace("](../examples/", "](../")
             .replace("python examples/cell_lab.py", "python cell_lab.py")
             .replace("仓库根目录", "解压后的 EnergyStorageLab 目录")
             .replace("https://7iinny.github.io/EnergyStorageLab/", "../EnergyStorageLab.html"))
    assets["docs/cell.md"] = stage / "cell.md"
    assets["docs/cell.md"].write_bytes(guide.encode("utf-8"))

    readme = (ROOT / "docs/study-pack.md").read_text(encoding="utf-8")
    readme = readme.replace("](cell.md)", "](docs/cell.md)")
    assets["README.md"] = stage / "README.md"
    assets["README.md"].write_bytes(readme.encode("utf-8"))

    # Fail before replacing the release if a future lesson links outside the pack.
    pages = {
        "README.md": readme,
        "docs/cell.md": guide,
        notebook.name: "\n".join("".join(cell["source"]) for cell in cells
                                 if cell["cell_type"] == "markdown"),
    }
    for name, text in pages.items():
        for ref in re.findall(r"\]\(([^)\s]+)", text):
            link = urlsplit(ref)
            if link.scheme or link.netloc or not link.path:
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), link.path))
            if target not in assets:
                raise ValueError(f"Missing study pack link in {name}: {ref}")


def main():
    if not HTML.is_file():
        raise SystemExit("Missing release/EnergyStorageLab.html. Run pnpm build first.")

    checker = ROOT / "examples/cell_lab.py"
    assets = {
        HTML.name: HTML,
        "LICENSE": ROOT / "LICENSE",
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

        stage_lessons(stage, assets)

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
