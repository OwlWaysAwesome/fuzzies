"""Build and check the upload for a static web host. Run from the repo root."""
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

code = [Path("index.html"), Path("style.css"), *sorted(Path(".").glob("*.js")),
        *sorted(Path("engine").glob("*.js"))]
assets = {Path(name) for file in code for name in
          re.findall(r"media/[\w./-]+\.(?:webp|svg|png|woff2)", file.read_text())}
# Fur swatch paths are assembled at runtime.
assets.update(Path(f"media/color{i}.webp") for i in range(6))
assets.update(Path("media/fonts").glob("*-LICENSE.txt"))
files = code + sorted(assets)
archive = Path("dist/Fuzzies-site.zip")
archive.parent.mkdir(exist_ok=True)
with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
    for file in files:
        bundle.write(file, file.as_posix())
    bundle.writestr("credits.txt",
        "Fuzzies adapts the Living Website starter and actor under CC BY 4.0 "
        "(https://creativecommons.org/licenses/by/4.0/). This edition includes "
        "new characters, shaders, choreography, layout and interaction logic. "
        "DM Sans and Fredoka licenses are in media/fonts/.\n")
with ZipFile(archive) as bundle:
    assert bundle.testzip() is None
    for file in files:
        assert bundle.read(file.as_posix()) == file.read_bytes(), file
    print(archive, len(bundle.namelist()), "files verified")
