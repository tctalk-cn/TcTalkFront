"""用「辰听」的耳廓符号生成网站 favicon（白底 + 品牌橙）。

- 只取耳朵（y<=EAR_BOTTOM），去掉微笑弧：favicon 尺寸下弧线只剩 1px，看不出是品牌，
  反而把可用高度分掉一半，耳朵会被压小。
- 小尺寸（<=32）先膨胀线条再缩放，否则 1.3px 的线在 16px 下直接消失。
"""
from PIL import Image, ImageChops, ImageFilter

SRC = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\build-output\favicon\symbol-src.png"
OUT_DIR = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\public"
EAR_BOTTOM = 1000          # 微笑弧从 1085 开始
WHITE = (255, 255, 255)
ORANGE = (221, 54, 22)
PAD = 0.10                 # 四周留白占比


def orange_mask(im):
    r, g, b = im.split()
    band = lambda ch, lo=None, hi=None: ch.point(
        lambda v: 255 if ((lo is None or v > lo) and (hi is None or v < hi)) else 0)
    return ImageChops.multiply(ImageChops.multiply(band(r, lo=150), band(g, hi=140)), band(b, hi=110))


def build(size, bold=False):
    im = Image.open(SRC).convert("RGB")
    im = im.crop((0, 0, im.width, EAR_BOTTOM))
    mask = orange_mask(im)
    if bold:
        mask = mask.filter(ImageFilter.MaxFilter(9))   # 约把 56 的线加粗到 ~64-72
    bbox = mask.getbbox()
    mask = mask.crop(bbox)
    side = int(size * (1 - 2 * PAD))
    scale = side / max(mask.width, mask.height)
    m = mask.resize((max(1, round(mask.width * scale)), max(1, round(mask.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGB", (size, size), WHITE)
    canvas.paste(Image.new("RGB", m.size, ORANGE), ((size - m.width) // 2, (size - m.height) // 2), m)
    return canvas


build(512).save(OUT_DIR + r"\favicon-512.png")
build(192).save(OUT_DIR + r"\favicon-192.png")
build(32, bold=True).save(OUT_DIR + r"\favicon-32.png")
build(16, bold=True).save(OUT_DIR + r"\favicon-16.png")
build(180).save(OUT_DIR + r"\apple-touch-icon.png")

sizes = [(16, 16), (32, 32), (48, 48), (64, 64)]
frames = [build(s, bold=True) for s, _ in sizes]
frames[0].save(OUT_DIR + r"\favicon.ico", format="ICO", sizes=sizes, append_images=frames[1:])
print("favicon done")
