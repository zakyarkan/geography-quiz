"""Membuat fonts/archivo.woff2 dari Archivo[wdth,wght].ttf (Google Fonts, lisensi OFL).

   pip install fonttools brotli
   curl -L -o archivo.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf"
   python fonts/buat.py archivo.ttf

Isinya: huruf Latin yang dipakai data/entities.json, angka tabular, dan dua tanda
(centang dan silang) yang digambar di sini karena tidak ada di huruf aslinya.
Jalankan ulang kalau ada nama baru dengan huruf yang belum tercakup."""
import io, json, math, pathlib, sys
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

AKAR = pathlib.Path(__file__).resolve().parent.parent
t = TTFont(sys.argv[1])
t = instancer.instantiateVariableFont(t, {"wdth": 100, "wght": (400, 400, 700)})

perlu = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))
perlu |= {ord(c) for c in "ăćčđęğıłńőœřşšțșžǫʻ–—‘’“”…•·×−←→↑↓✓✗"}
perlu |= {0x300, 0x301, 0x302, 0x303, 0x304, 0x306, 0x308, 0x30A, 0x30C, 0x323, 0x326, 0x327, 0x328}
for e in json.load(open(AKAR / "data/entities.json", encoding="utf8")):
    for k in ("n", "e", "cap", "o"):
        perlu |= {ord(c) for c in (e.get(k) or "")}

skala = t["head"].unitsPerEm / 1000


def tanda(nama, kode, ruas):
    pen = TTGlyphPen(None)
    for a, b in ruas:
        dx, dy = b[0] - a[0], b[1] - a[1]
        p = math.hypot(dx, dy)
        nx, ny = -dy / p * 46, dx / p * 46
        titik = [(a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)]
        pen.moveTo(tuple(round(v * skala) for v in titik[0]))
        for q in titik[1:]:
            pen.lineTo(tuple(round(v * skala) for v in q))
        pen.closePath()
    t["glyf"][nama] = pen.glyph()
    t["hmtx"][nama] = (round(740 * skala), 0)
    t["gvar"].variations[nama] = []
    for c in t["cmap"].tables:
        if c.isUnicode():
            c.cmap[kode] = nama


tanda("centang", 0x2713, [((96, 330), (302, 112)), ((262, 112), (650, 640))])
tanda("silang", 0x2717, [((130, 110), (610, 610)), ((130, 610), (610, 110))])
if "HVAR" in t:
    del t["HVAR"]
t.setGlyphOrder(t["glyf"].glyphOrder)
b = io.BytesIO()
t.save(b)
b.seek(0)
t = TTFont(b)

o = subset.Options()
o.layout_features = ["kern", "liga", "tnum", "mark", "mkmk", "ccmp", "locl", "calt", "case"]
o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
o.hinting = False
o.notdef_outline = True
s = subset.Subsetter(o)
s.populate(unicodes=perlu)
s.subset(t)
t.flavor = "woff2"
ke = AKAR / "fonts/archivo.woff2"
t.save(ke)
print(ke, ke.stat().st_size, "byte")
