"""Draws the app icon, the splash image and the store graphic. Run from the project folder: python store/make-artwork.py
The mark is our own: a wallet whose contents rise like a chart. It must not resemble bKash (docs/DECISIONS.md, D-21)."""
from PIL import Image, ImageDraw, ImageFont

PINK, DARK, WHITE = (212, 20, 95, 255), (166, 13, 73, 255), (255, 255, 255, 255)
SOFT = (255, 255, 255, 170)
SCALE = 4


def mark(size, body=WHITE, hole=PINK, bars=(SOFT, SOFT, WHITE)):
    """Transparent square with the mark filling it from edge to edge."""
    n = size * SCALE
    image = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    box = lambda x0, y0, x1, y1: [round(v * n) for v in (x0, y0, x1, y1)]
    for color, (x, top) in zip(bars, ((0.17, 0.27), (0.41, 0.15), (0.65, 0.02))):
        draw.rounded_rectangle(box(x, top, x + 0.18, 0.52), round(0.045 * n), fill=color)
    draw.rounded_rectangle(box(0.02, 0.36, 0.98, 0.98), round(0.13 * n), fill=body)
    draw.rounded_rectangle(box(0.62, 0.56, 1.0, 0.78), round(0.11 * n), fill=hole)
    draw.ellipse(box(0.69, 0.62, 0.79, 0.72), fill=body)
    if hole[3] == 0:  # drawing with a transparent color does not cut, so cut it out
        mask = Image.new('L', (n, n), 0)
        ImageDraw.Draw(mask).rounded_rectangle(box(0.62, 0.56, 1.0, 0.78), round(0.11 * n), fill=255)
        ImageDraw.Draw(mask).ellipse(box(0.69, 0.62, 0.79, 0.72), fill=0)
        image.paste((0, 0, 0, 0), (0, 0), mask)
    return image.resize((size, size), Image.LANCZOS)


def on(canvas, picture, center):
    canvas.alpha_composite(picture, (round(center[0] - picture.width / 2), round(center[1] - picture.height / 2)))
    return canvas


def background(width, height):
    image = Image.new('RGBA', (1, height))
    for y in range(height):
        t = y / max(1, height - 1)
        image.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(PINK, DARK)))
    return image.resize((width, height))


CLEAR = (255, 255, 255, 0)
white = (WHITE, WHITE, WHITE)
images = 'assets/images/'
icon = on(background(1024, 1024), mark(580), (512, 500))
icon.convert('RGB').save(images + 'icon.png', optimize=True)
icon.resize((512, 512), Image.LANCZOS).convert('RGB').save('store/play-icon.png', optimize=True)
# Android shows only the middle of these, so the mark stays inside the safe circle.
empty = lambda: Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
on(empty(), mark(440), (512, 500)).save(images + 'android-icon-foreground.png', optimize=True)
on(empty(), mark(440, hole=CLEAR, bars=white), (512, 500)).save(images + 'android-icon-monochrome.png', optimize=True)
background(1024, 1024).convert('RGB').save(images + 'android-icon-background.png', optimize=True)
mark(456).save(images + 'splash-icon.png', optimize=True)
on(Image.new('RGBA', (96, 96), (0, 0, 0, 0)), mark(80, hole=CLEAR, bars=white), (48, 48)).save(images + 'notification-icon.png', optimize=True)

feature = on(background(1024, 500), mark(230), (210, 245))
draw = ImageDraw.Draw(feature)
font = lambda size, weight: ImageFont.truetype(f'node_modules/@expo-google-fonts/inter/{weight}/Inter_{weight}.ttf', size)
draw.text((390, 165), 'Expense Tracker', font=font(66, '700Bold'), fill=WHITE)
draw.text((392, 255), 'Accounts, spending and loans.', font=font(32, '500Medium'), fill=WHITE)
draw.text((392, 300), 'Works without internet.', font=font(32, '500Medium'), fill=WHITE)
feature.convert('RGB').save('store/feature-graphic.png', optimize=True)
