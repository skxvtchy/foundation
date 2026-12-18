"""Generate the Baddies app icons (iOS, Android adaptive, favicon, splash).

Run from the project root:  python3 scripts/make-icons.py
Needs Pillow. Art: a white Pacifico "B" with a sparkle on a rose gradient.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
FONT = ROOT / "node_modules/@expo-google-fonts/pacifico/400Regular/Pacifico_400Regular.ttf"

TOP = (240, 122, 156)     # light rose
BOTTOM = (184, 52, 96)    # deep rose (brand #D9507A sits in between)
WHITE = (255, 255, 255, 255)


def gradient(size: int) -> Image.Image:
    """Diagonal rose gradient with a soft glow in the upper-left."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x * 0.35 + y * 0.65) / size
            px[x, y] = tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3))
    glow = Image.new("L", (size, size), 0)
    ImageDraw.Draw(glow).ellipse(
        (-size * 0.25, -size * 0.35, size * 0.75, size * 0.55), fill=70
    )
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.12))
    img.paste(Image.new("RGB", (size, size), (255, 214, 226)), (0, 0), glow)
    return img


def sparkle(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill) -> None:
    """Four-point star."""
    pts = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        rad = r if i % 2 == 0 else r * 0.22
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=fill)


def glyph_layer(size: int, scale: float, fill=WHITE, shadow=True) -> Image.Image:
    """Transparent layer with the centered "B" and sparkle. scale = glyph height / size."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    font = ImageFont.truetype(str(FONT), round(size * scale))
    d = ImageDraw.Draw(layer)
    l, t, r, b = d.textbbox((0, 0), "B", font=font)
    w, h = r - l, b - t
    x = (size - w) / 2 - l - size * 0.015
    y = (size - h) / 2 - t + size * 0.02
    if shadow:
        sh = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((x, y + size * 0.018), "B", font=font, fill=(110, 20, 55, 110))
        layer = Image.alpha_composite(layer, sh.filter(ImageFilter.GaussianBlur(size * 0.02)))
        d = ImageDraw.Draw(layer)
    d.text((x, y), "B", font=font, fill=fill)
    # sparkle at the upper-right of the letter
    sparkle(d, x + l + w * 1.02, y + t + h * 0.08, size * scale * 0.13, fill)
    sparkle(d, x + l + w * 1.20, y + t + h * 0.30, size * scale * 0.06, fill)
    return layer


def render(size: int, scale: float, background: bool = True, **kw) -> Image.Image:
    # draw at 2x and downsample for smooth edges
    big = size * 2
    art = glyph_layer(big, scale, **kw)
    if background:
        base = gradient(big).convert("RGBA")
        art = Image.alpha_composite(base, art)
    return art.resize((size, size), Image.LANCZOS)


def main() -> None:
    # iOS: full-bleed square, no alpha (App Store rejects transparency)
    render(1024, 0.62).convert("RGB").save(ASSETS / "icon.png")
    # Android adaptive: glyph inside the 66% safe zone, gradient as background layer
    render(512, 0.42, background=False).save(ASSETS / "android-icon-foreground.png")
    gradient(512).save(ASSETS / "android-icon-background.png")
    render(432, 0.42, background=False, shadow=False).save(ASSETS / "android-icon-monochrome.png")
    # Web favicon
    render(48, 0.62).save(ASSETS / "favicon.png")
    print("wrote icons to", ASSETS)


if __name__ == "__main__":
    main()
