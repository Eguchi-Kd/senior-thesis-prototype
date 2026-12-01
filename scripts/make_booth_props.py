# 窓口の手前（職員側のカウンター）に置く小物のドット絵を作る。
# 相談者がガラスの外、プレイヤーが窓口の中にいると一目で分かるよう、手前に職員の持ち物を置く。
# 色は app/desk/desk.css のパレット（assets_src/pixellab/palette.json と同じ値）だけを使う。
# 使い方：python scripts/make_booth_props.py  → public/desk/props/pencup.png, tray.png
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "desk" / "props"

INK = (27, 26, 33, 255)
SLATE = (107, 104, 120, 255)
ASH = (168, 165, 176, 255)
PAPER = (241, 237, 226, 255)
PAPER_SHADE = (217, 210, 191, 255)
NAVY = (47, 74, 122, 255)
BLUE = (63, 127, 196, 255)
RED = (194, 65, 59, 255)
YELLOW = (233, 194, 74, 255)
_ = (0, 0, 0, 0)


def draw(rows: list[str], palette: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    h, w = len(rows), len(rows[0])
    im = Image.new("RGBA", (w, h), _)
    for y, row in enumerate(rows):
        assert len(row) == w, f"行の長さが違う: {y}"
        for x, ch in enumerate(row):
            im.putpixel((x, y), palette[ch])
    return im


PAL = {".": _, "k": INK, "s": SLATE, "a": ASH, "p": PAPER, "q": PAPER_SHADE, "n": NAVY, "b": BLUE, "r": RED, "y": YELLOW}

# ペン立て（幅9×高さ14）：紺のカップに赤・黒・黄のペン
PENCUP = [
    "..k...k..",
    ".kr..kyk.",
    ".kr.k.yk.",
    ".kr.k.yk.",
    "..kr.kyk.",
    "..kr.kk..",
    "kkkkkkkkk",
    "knbbbbbnk",
    "knbnnnnnk",
    "knnnnnnnk",
    "knnnnnnnk",
    "knnnnnnnk",
    "knnnnnnnk",
    "kkkkkkkkk",
]

# 書類トレイ（幅16×高さ7）：灰色のトレイに用紙の束
TRAY = [
    "...kkkkkkkkkk...",
    "..kppppppppppk..",
    ".kqpppppppppppk.",
    "kkkkkkkkkkkkkkkk",
    "kaaaaaaaaaaaaaak",
    "kssssssssssssssk",
    "kkkkkkkkkkkkkkkk",
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    draw(PENCUP, PAL).save(OUT / "pencup.png")
    draw(TRAY, PAL).save(OUT / "tray.png")
    print("saved", OUT / "pencup.png", OUT / "tray.png")


if __name__ == "__main__":
    main()
