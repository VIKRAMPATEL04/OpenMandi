"""Create standalone dashboard, field guide and one installer for each runtime."""
from base64 import b64encode
from pathlib import Path
from hashlib import sha256
import json
import re
import shutil
import subprocess
import sys
import tomllib


def embed(match):
    path = Path("docs") / match[0]
    mime = {".webp": "image/webp", ".ttf": "font/ttf", ".svg": "image/svg+xml"}[path.suffix]
    return f"data:{mime};base64," + b64encode(path.read_bytes()).decode()


def standalone():
    root = Path("docs")
    html = (root / "index.html").read_text(encoding="utf8")
    html = html.replace('<link rel="stylesheet" href="style.css">',
                        '<style>' + (root / "style.css").read_text(encoding="utf8") + '</style>')
    html = re.sub(r'<script src="([^"]+)"></script>',
                  lambda m: '<script>\n' + (root / m[1]).read_text(encoding="utf8") + '\n</script>', html)
    html = re.sub(r'assets/[\w.]+\.(?:ttf|svg|webp)', embed, html)
    notices = [Path(p).read_text(encoding="utf8") for p in ("LICENSE", "docs/assets/OFL.txt")]
    return html + '\n<!--\n' + '\n'.join(notices) + '\n-->'


def main():
    out = Path("dist")
    if out.exists() and any(out.iterdir()):
        sys.exit("Choose a clean working tree with an empty dist directory.")
    out.mkdir(exist_ok=True)
    version = json.loads(Path("package.json").read_text())["version"]
    if version != tomllib.loads(Path("pyproject.toml").read_text())["project"]["version"]:
        sys.exit("Versions must match.")
    subprocess.run(["npm", "pack", "--ignore-scripts", "--pack-destination", str(out)], check=True)
    subprocess.run([sys.executable, "-m", "pip", "wheel", ".", "--no-deps",
                    "--no-build-isolation", "--no-index", "-w", str(out)], check=True)
    (out / "OpenMandi.html").write_text(standalone(), encoding="utf8")
    for path in ("OpenMandi-Field-Guide.pdf", "examples/prices.csv"):
        shutil.copyfile(path, out / Path(path).name)
    expected = {f"openmandi_india-{version}-py3-none-any.whl",
                f"vikrampatel04-openmandi-{version}.tgz", "OpenMandi.html",
                "OpenMandi-Field-Guide.pdf", "prices.csv"}
    if {p.name for p in out.iterdir()} != expected:
        sys.exit("Unexpected release files")
    (out / "SHA256SUMS.txt").write_text("".join(
        f"{sha256((out / name).read_bytes()).hexdigest()}  {name}\n" for name in sorted(expected)
    ), encoding="utf8")


if __name__ == "__main__":
    main()
