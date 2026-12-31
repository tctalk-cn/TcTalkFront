"""从"字标版"辰听图标生成 Android 全套图标（v4）。

与 v3 的差别：标志从白色线条变成橙色汉字，所以
- adaptive 背景色改成奶油白，foreground 抽的是橙色笔画
- legacy 图标直接整图圆角裁剪
坑点：奶油底不是纯白，不能用"近白"判形状，仍靠橙色像素量圆角半径。
"""
from PIL import Image, ImageDraw, ImageChops
import os

SRC = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\assets\brand\chenting-mark.png"
RES = r"C:\Users\Administrator\IdeaProjects\TcTalkFront\android\app\src\main\res"

im = Image.open(SRC).convert("RGBA")
w, h = im.size
r_ch, g_ch, b_ch, _ = im.split()

def band(ch, lo=None, hi=None):
    return ch.point(lambda v: 255 if ((lo is None or v > lo) and (hi is None or v < hi)) else 0)

# 橙色笔画：R 高、G 中、B 低
orange = ImageChops.multiply(ImageChops.multiply(band(r_ch, lo=170), band(g_ch, hi=175)), band(b_ch, hi=140))

row0 = [orange.getpixel((x, 0)) for x in range(w)]
xs = [i for i, v in enumerate(row0) if v > 127]
radius = xs[0] if xs else int(w * 0.22)
print("corner radius", radius)

shape = Image.new("L", (w, h), 0)
ImageDraw.Draw(shape).rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)

for d in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
    os.makedirs(os.path.join(RES, f"mipmap-{d}"), exist_ok=True)

DENS = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FG = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

base = im.copy()
base.putalpha(shape)
base = base.crop(shape.getbbox())

for d, s in DENS.items():
    p = os.path.join(RES, f"mipmap-{d}")
    sq = base.resize((s, s), Image.LANCZOS)
    sq.save(os.path.join(p, "ic_launcher.png"))
    m = Image.new("L", (s, s), 0)
    ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    sq.copy().convert("RGBA").putalpha(m)
    rnd = sq.copy()
    rnd.putalpha(m)
    rnd.save(os.path.join(p, "ic_launcher_round.png"))

# foreground：橙色笔画本身（保留原色），落在 58% 安全区
mark = im.copy()
mark.putalpha(orange)
bbox = mark.getbbox()
print("mark bbox", bbox)
mark = mark.crop(bbox)
mw, mh = mark.size

FOREGROUND_RATIO = 0.54   # 内容占 foreground 画布的比例（实测压到 0.40 只让桌面外圈换成别的色调，并没消掉，所以回到 0.54）

for d, canvas in FG.items():
    # 上下构图（耳在上、字在下），按最长边取比例
    t = int(canvas * FOREGROUND_RATIO)
    sc = t / max(mw, mh)
    nm = mark.resize((max(1, round(mw * sc)), max(1, round(mh * sc))), Image.LANCZOS)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(nm, ((canvas - nm.width) // 2, (canvas - nm.height) // 2))
    out.save(os.path.join(RES, f"mipmap-{d}", "ic_launcher_foreground.png"))

# 应用内登录页用的整枚图标（浅底带字，直接当品牌块）
t = 216
base.resize((t, t), Image.LANCZOS).save(
    r"C:\Users\Administrator\IdeaProjects\TcTalkFront\src\assets\brand\brand-icon.png")
print("done, mark size", (mw, mh))
