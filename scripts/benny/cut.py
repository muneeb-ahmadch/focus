"""Cut Benny the Badger's poses out of the character sheet and single-pose art.

Usage: python3 scripts/benny/cut.py path/to/benny-sheet.png [path/to/pose-dir]

The pose dir holds one picture per extra pose (see POSE_FILES), each a single
Benny on a white background.

Each pose is cropped from a rough region of the sheet (fractions of its size,
chosen to leave out the text labels), the white background that touches the
crop edge is made transparent, the light anti-aliased fringe next to it is
un-mixed from white so no halo shows on dark cards, and the result is trimmed.
Writes apps/mobile/assets/benny/*.png and regenerates src/mascot/art.ts plus
the test fixture's pixel sizes.
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MOBILE = ROOT / "apps/mobile"
OUT_DIR = MOBILE / "assets/benny"

# key -> (file name, left, top, right, bottom) as fractions of the sheet
REGIONS = {
    "car": ("car", 0.00, 0.00, 0.48, 0.225),
    "thumbsUp": ("thumbs-up", 0.59, 0.225, 0.93, 0.53),
    "quizMaster": ("quiz-master", 0.015, 0.665, 0.31, 0.905),
    "roadHero": ("road-hero", 0.355, 0.665, 0.66, 0.905),
    "hazardSpotter": ("hazard-spotter", 0.68, 0.665, 1.00, 0.905),
}

# key -> (file name in the pose dir, output file name)
POSE_FILES = {
    "oops": ("oops.png", "oops"),
    "thinking": ("thinking.png", "thinking"),
    "celebrating": ("celebrating.png", "celebrating"),
    "explainer": ("explainer.png", "explainer"),
}

# White gaps the outline closes off (under the car, between legs), in the
# source picture's pixels (the sheet, or the pose's own file).
HOLES = {
    "car": [(300, 297)],
    "roadHero": [(544, 1386)],
    "hazardSpotter": [(910, 1386)],
    "oops": [(462, 952)],
    "thinking": [(481, 964)],
}

WHITE_TOLERANCE = 40  # how far from pure white still counts as background
FRINGE_PX = 3
PAD = 6


def cut(sheet: Image.Image, box: tuple[float, float, float, float], holes: list[tuple[int, int]]) -> Image.Image:
    w, h = sheet.size
    l, t, r, b = box
    crop = sheet.crop((round(l * w), round(t * h), round(r * w), round(b * h))).convert("RGB")

    # Flood the background from a 1px white frame so every edge is a seed.
    framed = Image.new("RGB", (crop.width + 2, crop.height + 2), (255, 255, 255))
    framed.paste(crop, (1, 1))
    marker = (255, 0, 255)
    ImageDraw.floodfill(framed, (0, 0), marker, thresh=WHITE_TOLERANCE)
    ox, oy = round(l * w) - 1, round(t * h) - 1
    for hx, hy in holes:
        seed = (hx - ox, hy - oy)
        if min(framed.getpixel(seed)) < 255 - WHITE_TOLERANCE:
            raise SystemExit(f"hole seed {(hx, hy)} is not on white")
        ImageDraw.floodfill(framed, seed, marker, thresh=WHITE_TOLERANCE)
    bg = Image.eval(
        ImageChops.difference(framed, Image.new("RGB", framed.size, marker)).convert("L"),
        lambda v: 255 if v == 0 else 0,
    ).crop((1, 1, crop.width + 1, crop.height + 1))

    alpha = ImageChops.invert(bg)
    near_bg = bg.filter(ImageFilter.MaxFilter(FRINGE_PX * 2 + 1))
    rgba = crop.convert("RGBA")
    px, a_px, near = rgba.load(), alpha.load(), near_bg.load()
    for y in range(crop.height):
        for x in range(crop.width):
            if a_px[x, y] == 0:
                px[x, y] = (0, 0, 0, 0)
                continue
            if not near[x, y]:
                continue
            # colour-to-alpha against white: light fringe pixels become partly transparent
            r_, g_, b_, _ = px[x, y]
            a = max(255 - r_, 255 - g_, 255 - b_) / 255
            if a >= 1:
                continue
            if a <= 0.02:
                px[x, y] = (0, 0, 0, 0)
                continue
            un = lambda c: max(0, min(255, round(255 - (255 - c) / a)))
            px[x, y] = (un(r_), un(g_), un(b_), round(a * 255))

    bbox = rgba.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bbox:
        raise SystemExit(f"nothing found in region {box}")
    l2, t2, r2, b2 = bbox
    return rgba.crop((max(0, l2 - PAD), max(0, t2 - PAD), min(rgba.width, r2 + PAD), min(rgba.height, b2 + PAD)))


def main() -> None:
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    sheet = Image.open(sys.argv[1])
    pose_dir = Path(sys.argv[2]) if len(sys.argv) == 3 else None
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sizes: dict[str, tuple[str, int, int]] = {}
    for key, (name, *box) in REGIONS.items():
        img = cut(sheet, tuple(box), HOLES.get(key, []))
        img.save(OUT_DIR / f"{name}.png", optimize=True)
        sizes[key] = (name, img.width, img.height)
        print(f"{name}.png  {img.width}x{img.height}")
    for key, (src, name) in POSE_FILES.items() if pose_dir else ():
        img = cut(Image.open(pose_dir / src), (0, 0, 1, 1), HOLES.get(key, []))
        img.save(OUT_DIR / f"{name}.png", optimize=True)
        sizes[key] = (name, img.width, img.height)
        print(f"{name}.png  {img.width}x{img.height}")

    keys = " | ".join(f"'{k}'" for k in sizes)
    rows = "\n".join(
        f"  {k}: {{ source: require('../../assets/benny/{n}.png'), width: {w}, height: {h} }},"
        for k, (n, w, h) in sizes.items()
    )
    (MOBILE / "src/mascot").mkdir(exist_ok=True)
    (MOBILE / "src/mascot/art.ts").write_text(
        "import type { ImageSourcePropType } from 'react-native';\n\n"
        "// Generated by scripts/benny/cut.py from the Benny character sheet. Do not edit.\n"
        "// Metro bundles images only through require().\n"
        "/* eslint-disable @typescript-eslint/no-require-imports */\n"
        f"export type BennyArt = {keys};\n\n"
        "export const BENNY_ART: Record<BennyArt, { source: ImageSourcePropType; width: number; height: number }> = {\n"
        f"{rows}\n}};\n"
    )

    fixture = MOBILE / "src/testing/mascotArtFixture.ts"
    text = fixture.read_text()
    for k, (_, w, h) in sizes.items():
        text = re.sub(rf"fake\('{k}', \d+, \d+\)", f"fake('{k}', {w}, {h})", text)
    fixture.write_text(text)


if __name__ == "__main__":
    main()
