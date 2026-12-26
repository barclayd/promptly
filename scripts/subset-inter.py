# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1"]
# ///
"""Generate the public Inter subset and the two non-overlapping CSS ranges."""

import hashlib
import html
import json
import sys
from io import BytesIO
from itertools import groupby
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


def unicode_range(points: set[int]) -> str:
    ranges = []
    # In a contiguous run the difference between the codepoint and index is fixed.
    for _, run in groupby(enumerate(sorted(points)), lambda item: item[1] - item[0]):
        values = [value for _, value in run]
        first, last = values[0], values[-1]
        ranges.append(f"U+{first:X}" if first == last else f"U+{first:X}-{last:X}")
    return ",".join(ranges)


def build(output: Path) -> dict[str, str]:
    fonts = output / "fonts"
    # Keep the original metrics, glyph IDs and names. Recomputing these on
    # the reduced character set can change how Chrome rasterises the text.
    font = TTFont(fonts / "inter-latin.woff2", recalcTimestamp=False, recalcBBoxes=False)
    supported = set(font.getBestCmap())

    # Include ASCII, currency, spaces and punctuation used by the animated
    # demos, even if a particular frame is absent from the static HTML.
    used = {p for p in supported if p < 128 or p >= 0x2000}
    used.update(map(ord, "\u00a0£©"))
    components = Path(__file__).parent.parent / "app/components/landing"
    for page in output.rglob("*.html"):
        used.update(map(ord, set(html.unescape(page.read_text(encoding="utf-8")))))
    for component in components.rglob("*.tsx"):
        used.update(map(ord, set(component.read_text(encoding="utf-8"))))

    options = subset.Options(
        layout_features=["*"],
        name_IDs=["*"],
        name_languages=["*"],
        notdef_outline=True,
        retain_gids=True,
        glyph_names=True,
        prune_unicode_ranges=False,
        prune_codepage_ranges=False,
    )
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=used & supported)
    subsetter.subset(font)
    included = set(font.getBestCmap())
    if (used & supported) - included:
        raise ValueError("The public font is missing required characters")

    buffer = BytesIO()
    font.save(buffer)
    data = buffer.getvalue()
    name = f"inter-public-{hashlib.sha256(data).hexdigest()[:10]}.woff2"
    (fonts / name).write_bytes(data)
    return {
        "file": f"/fonts/{name}",
        "range": unicode_range(included),
        "fallback": unicode_range(supported - included),
    }


if __name__ == "__main__":
    print(json.dumps(build(Path(sys.argv[1]))))
