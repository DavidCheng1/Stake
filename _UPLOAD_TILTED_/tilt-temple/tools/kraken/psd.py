# Minimal layered PSD writer (RGB 8-bit, RLE), bottom layer first.
import struct, json, os, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"))
from PIL import Image
def packbits(row):
    n = len(row); idx = np.flatnonzero(np.diff(row)) + 1
    starts = [0] + idx.tolist(); ends = idx.tolist() + [n]
    out = bytearray(); lit = bytearray()
    def flush():
        nonlocal lit
        for i in range(0, len(lit), 128):
            c = lit[i:i + 128]; out.append(len(c) - 1); out.extend(c)
        lit = bytearray()
    vals = row.tolist()
    for s, e in zip(starts, ends):
        L = e - s; v = vals[s]
        if L >= 3:
            flush()
            while L > 0:
                k = min(L, 128)
                if k < 3: lit.extend([v] * k); break
                out.append((257 - k) & 0xFF); out.append(v); L -= k
        else: lit.extend([v] * L)
    flush(); return bytes(out)
def rle_channel(arr):
    rows = [packbits(r) for r in arr]
    return struct.pack(">H", 1) + b"".join(struct.pack(">H", len(r)) for r in rows) + b"".join(rows)
def pascal(name):
    b = name.encode("ascii", "replace")[:255]; s = bytes([len(b)]) + b
    return s + b"\0" * ((4 - len(s) % 4) % 4)
def write_psd(path, layers, composite):
    W, H = composite.size
    recs = bytearray(); data = bytearray()
    for name, im in layers:
        a = np.asarray(im.convert("RGBA")); al = a[:, :, 3]
        ys, xs = np.nonzero(al)
        if len(ys) == 0: continue
        t, l, b, r = ys.min(), xs.min(), ys.max() + 1, xs.max() + 1
        crop = a[t:b, l:r]
        chans = [(0, crop[:, :, 0]), (1, crop[:, :, 1]), (2, crop[:, :, 2]), (-1, crop[:, :, 3])]
        enc = [(cid, rle_channel(np.ascontiguousarray(c))) for cid, c in chans]
        enc = [(cid, e + b"\0" * (len(e) % 2)) for cid, e in enc]  # even-length blocks: harmless for spec readers, needed by some simple ones
        recs += struct.pack(">iiiiH", int(t), int(l), int(b), int(r), len(enc))
        for cid, e in enc: recs += struct.pack(">hI", cid, len(e))
        extra = struct.pack(">I", 0) + struct.pack(">I", 0) + pascal(name)
        recs += b"8BIMnorm" + bytes([255, 0, 0, 0]) + struct.pack(">I", len(extra)) + extra
        for _, e in enc: data += e
    count = len(recs and layers)
    info = struct.pack(">h", sum(1 for _, im in layers if np.asarray(im.convert("RGBA"))[:, :, 3].any())) + recs + data
    if len(info) % 4: info += b"\0" * (4 - len(info) % 4)
    lmi = struct.pack(">I", len(info)) + info + struct.pack(">I", 0)
    comp = np.asarray(composite.convert("RGB"))
    rows = [packbits(np.ascontiguousarray(comp[y, :, c])) for c in range(3) for y in range(H)]
    img = struct.pack(">H", 1) + b"".join(struct.pack(">H", len(r)) for r in rows) + b"".join(rows)
    with open(path, "wb") as f:
        f.write(b"8BPS" + struct.pack(">H", 1) + b"\0" * 6 + struct.pack(">HIIHH", 3, H, W, 8, 3))
        f.write(struct.pack(">I", 0)); f.write(struct.pack(">I", 0))
        f.write(struct.pack(">I", len(lmi)) + lmi); f.write(img)
ORDER = ["background"] + json.load(open("order.json"))
layers = [(k, Image.open(f"parts/{k}.png")) for k in ORDER]
write_psd("Kraken_Rig.psd", layers, Image.open("kraken_poster.png"))
