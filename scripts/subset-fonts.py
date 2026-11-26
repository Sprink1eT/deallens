"""
只保留页面源码里用到的 Noto Serif SC 字形分片，生成 src/fonts.css。

用法（改了页面文案、出现新汉字后重跑一次）：
  npm i -D --no-save @fontsource/noto-serif-sc
  python scripts/subset-fonts.py
  npm uninstall @fontsource/noto-serif-sc

上传截图里识别出的店名、菜名如果用到了不在分片里的字，
浏览器会自动回退到系统宋体（Songti SC / SimSun），不影响显示。
"""
import pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
PKG = ROOT / "node_modules/@fontsource/noto-serif-sc"
OUT_FONTS = ROOT / "src/assets/fonts"
WEIGHTS = ("700", "900")

chars = set()
for p in list((ROOT / "src").rglob("*.ts*")) + [ROOT / "index.html"]:
    chars.update(ord(c) for c in p.read_text(encoding="utf-8"))

def covers(ranges: str) -> bool:
    for part in ranges.split(","):
        part = part.strip().removeprefix("U+")
        lo, _, hi = part.partition("-")
        lo, hi = int(lo, 16), int(hi or lo, 16)
        if any(lo <= c <= hi for c in chars):
            return True
    return False

if OUT_FONTS.exists():
    shutil.rmtree(OUT_FONTS)
OUT_FONTS.mkdir(parents=True)
blocks = ["/* 只保留页面用到的字形分片（由 scripts/subset-fonts.py 生成），加载更快、部署文件更少 */"]
for w in WEIGHTS:
    css = (PKG / f"{w}.css").read_text(encoding="utf-8")
    for face in re.findall(r"@font-face\s*{[^}]*}", css):
        rng = re.search(r"unicode-range:\s*([^;]+);", face).group(1)
        if not covers(rng):
            continue
        url = re.search(r"url\(\./files/([^)]+\.woff2)\)", face).group(1)
        shutil.copy(PKG / "files" / url, OUT_FONTS / url)
        blocks.append(
            "@font-face {\n  font-family: 'Noto Serif SC';\n  font-style: normal;\n  font-display: swap;\n"
            f"  font-weight: {w};\n  src: url(./assets/fonts/{url}) format('woff2');\n  unicode-range: {rng};\n}}"
        )
(ROOT / "src/fonts.css").write_text("\n".join(blocks) + "\n", encoding="utf-8")
print(f"{len(blocks) - 1} font chunks kept")
