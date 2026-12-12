"""Build the app icon, Android adaptive icon and splash from Benny's artwork.

    python3 scripts/icons/make.py preview OUT_DIR   # all options + a comparison sheet
    python3 scripts/icons/make.py build OPTION      # write the chosen option into apps/mobile/assets
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
BENNY = ROOT / "apps/mobile/assets/benny"
ASSETS = ROOT / "apps/mobile/assets"
FONT = ROOT / "node_modules/@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf"

NAVY = (19, 32, 58)
NAVY_DEEP = (12, 21, 40)
AMBER = (242, 165, 22)
PAPER = (244, 241, 234)

# head-and-shoulders crop boxes (left, top, right, bottom) in each source image
HEAD = {"explainer": (195, 20, 625, 450)}
# the road sign Benny stands beside pokes into the crop on the left
ERASE = {"explainer": [(0, 270, 222, 1001), (603, 0, 792, 262)]}

OPTIONS = {
    "a": {"name": "Navy + amber halo", "pose": "explainer", "bg": NAVY, "halo": AMBER},
    "b": {"name": "Amber", "pose": "explainer", "bg": AMBER, "halo": None},
    "c": {"name": "Paper", "pose": "explainer", "bg": PAPER, "halo": None},
}


def head(pose: str, size: int) -> Image.Image:
    art = Image.open(BENNY / f"{pose}.png").convert("RGBA")
    clear = Image.new("RGBA", art.size, (0, 0, 0, 0))
    for box in ERASE.get(pose, []):
        art.paste(clear.crop(box), box)
    return art.crop(HEAD[pose]).resize((size, size), Image.LANCZOS)


def outline(im: Image.Image, width: int, colour) -> Image.Image:
    # a soft paper-coloured rim keeps the dark outline from vanishing on navy
    alpha = im.split()[3].filter(ImageFilter.MaxFilter(width * 2 + 1))
    rim = Image.new("RGBA", im.size, colour + (0,))
    rim.putalpha(alpha)
    rim.alpha_composite(im)
    return rim


def compose(opt: dict, size: int = 1024, art_scale: float = 0.84, rounded: bool = False) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), opt["bg"] + (255,))
    d = ImageDraw.Draw(canvas)
    if opt.get("road"):
        # a dashed amber centre line running up the bottom of the tile
        lane = int(size * 0.2)
        d.polygon(
            [(size * 0.5 - lane, size), (size * 0.5 + lane, size), (size * 0.5 + lane * 0.35, size * 0.55), (size * 0.5 - lane * 0.35, size * 0.55)],
            fill=NAVY_DEEP,
        )
        for i in range(4):
            y0 = size * (0.62 + i * 0.1)
            d.rectangle([size * 0.5 - 6 - i * 2, y0, size * 0.5 + 6 + i * 2, y0 + size * 0.05], fill=AMBER)
    if opt.get("halo"):
        r = int(size * 0.40)
        c = size // 2
        d.ellipse([c - r, c - r + int(size * 0.06), c + r, c + r + int(size * 0.06)], fill=opt["halo"])
    art_size = int(size * art_scale)
    art = outline(head(opt["pose"], art_size), max(2, size // 160), PAPER)
    x = (size - art_size) // 2
    y = size - art_size
    canvas.alpha_composite(art, (x, y))
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.225), fill=255)
        canvas.putalpha(mask)
    return canvas


def adaptive_foreground(opt: dict) -> Image.Image:
    # Android masks the outer third, so the art sits inside the middle 66%
    fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    inner = compose({**opt, "bg": opt["bg"]}, size=684)
    fg.alpha_composite(inner, (170, 170))
    return fg


def badge() -> Image.Image:
    # native splash: a round amber badge with Benny's head; the animated intro starts from this exact frame
    d = 680
    disc = Image.new("RGBA", (d, d), AMBER + (255,))
    art_size = int(d * 0.9)
    art = outline(head("explainer", art_size), 4, PAPER)
    disc.alpha_composite(art, ((d - art_size) // 2, d - art_size + int(d * 0.04)))
    mask = Image.new("L", (d, d), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, d - 1, d - 1], fill=255)
    disc.putalpha(mask)
    im = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    im.alpha_composite(disc, ((1024 - d) // 2, (1024 - d) // 2))
    return im


def preview(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGB", (1500, 1150), NAVY_DEEP)
    d = ImageDraw.Draw(sheet)
    label_font = ImageFont.truetype(str(FONT), 44)
    small_font = ImageFont.truetype(str(FONT), 22)
    for i, (key, opt) in enumerate(OPTIONS.items()):
        compose(opt).convert("RGB").save(out / f"icon-{key}.png")
        x0 = 60 + i * 480
        big = compose(opt, size=400, rounded=True)
        sheet.paste(big, (x0, 90), big)
        d.text((x0, 20), f"{key.upper()}  {opt['name']}", font=label_font, fill=PAPER)
        # how it reads on a home screen: 180px and 120px
        for j, s in enumerate((180, 120)):
            ic = compose(opt, size=s, rounded=True)
            sheet.paste(ic, (x0 + j * 210, 530), ic)
        d.text((x0, 730), "home screen sizes", font=small_font, fill=(150, 160, 180))
    sp_bg = Image.new("RGBA", (1024, 1024), NAVY + (255,))
    sp_bg.alpha_composite(badge())
    sheet.paste(sp_bg.resize((300, 300), Image.LANCZOS), (60, 800))
    d.text((390, 820), "Splash badge (same for every option)", font=small_font, fill=PAPER)
    sheet.save(out / "options.png")
    sp_bg.convert("RGB").save(out / "splash-preview.png")


def build(key: str) -> None:
    opt = OPTIONS[key]
    compose(opt).convert("RGB").save(ASSETS / "icon.png")
    adaptive_foreground(opt).save(ASSETS / "adaptive-icon.png")
    badge().save(ASSETS / "splash.png")
    compose(opt, size=196).convert("RGB").save(ASSETS / "favicon.png")


if __name__ == "__main__":
    cmd, arg = sys.argv[1], sys.argv[2]
    if cmd == "preview":
        preview(Path(arg))
    else:
        build(arg)
