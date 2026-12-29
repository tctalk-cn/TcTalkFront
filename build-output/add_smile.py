"""在「辰听」下方补微笑弧线，并重建一张干净的图标源图（v5）。

历史坑：
- v1/v2 用 ImageDraw.arc，弧两端切线斜，补的圆头变成疙瘩，半径小线宽大时像订书钉 → 改二次贝塞尔。
- v4 用"擦掉原位置再贴回去"做居中，边缘抗锯齿像素擦不干净，弧线下方出现一层淡影。
v5 改成重建画布：先取橙色蒙版做成 RGBA 内容图，再往全新的奶油底圆角画布上合成，
没有任何擦除动作，也就没有残影；超采样 6 倍消除折线锯齿。
"""
from PIL import Image, ImageDraw, ImageChops

SRC = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\assets\brand\chenting-mark-nosmile.png"
OUT = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\assets\brand\chenting-mark.png"
CREAM = (255, 255, 255)
COLOR = (221, 54, 22)
RADIUS = 337

im = Image.open(SRC).convert("RGB")
w, h = im.size

S = 6
stroke = 56
p0, pc, p1 = (610, 1326), (766, 1478), (922, 1326)

mask = Image.new("L", (w * S, h * S), 0)
d = ImageDraw.Draw(mask)
pts, STEPS = [], 240
for i in range(STEPS + 1):
    t = i / STEPS
    x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * pc[0] + t ** 2 * p1[0]
    y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * pc[1] + t ** 2 * p1[1]
    pts.append((x * S, y * S))
d.line(pts, fill=255, width=stroke * S, joint="curve")
r = stroke / 2
for pt in (p0, p1):
    d.ellipse(((pt[0] - r) * S, (pt[1] - r) * S, (pt[0] + r) * S, (pt[1] + r) * S), fill=255)
mask = mask.resize((w, h), Image.LANCZOS)

im.paste(Image.new("RGB", (w, h), COLOR), (0, 0), mask)

# 橙色内容 = 耳 + 字 + 弧，做成带 alpha 的内容图
r_ch, g_ch, b_ch = im.split()
band = lambda ch, lo=None, hi=None: ch.point(
    lambda v: 255 if ((lo is None or v > lo) and (hi is None or v < hi)) else 0)
orange = ImageChops.multiply(ImageChops.multiply(band(r_ch, lo=150), band(g_ch, hi=140)), band(b_ch, hi=110))
content = im.convert("RGBA")
content.putalpha(orange)
bbox = content.getbbox()
content = content.crop(bbox)
cw, chh = content.size
print("content", bbox, (cw, chh))

canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
shape = Image.new("L", (w, h), 0)
ImageDraw.Draw(shape).rounded_rectangle((0, 0, w - 1, h - 1), radius=RADIUS, fill=255)
canvas.paste(Image.new("RGB", (w, h), CREAM), (0, 0), shape)
canvas.alpha_composite(content, ((w - cw) // 2, (h - chh) // 2))
canvas.convert("RGB").save(OUT)
print("rebuilt, top margin", (h - chh) // 2)
