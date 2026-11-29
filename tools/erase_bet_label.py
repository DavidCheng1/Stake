"""Usage: python tools/erase_bet_label.py ghost-duels-web/assets/bg.webp ghost-duels-web/assets/bg-social.webp zoom.png
bg-social.webp: bg.webp with the painted BET label erased (each row blended from the panel left and right of it)."""
import sys
from PIL import Image
import numpy as np
src, out, zoom = sys.argv[1:4]
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
x0, x1, y0, y1 = 1049, 1131, 1266, 1321   # the label with its outline, including where it overlaps the gold bar
L = a[y0:y1, x0-6:x0].mean(axis=1); R = a[y0:y1, x1:x1+6].mean(axis=1)
t = np.linspace(0, 1, x1 - x0)[None, :, None]
a[y0:y1, x0:x1] = L[:, None, :] * (1 - t) + R[:, None, :] * t
im = Image.fromarray(a.round().clip(0, 255).astype('uint8'))
im.save(out, quality=90, method=6)
c = im.crop((980, 1245, 1200, 1335)); c.resize((c.width * 4, c.height * 4), Image.NEAREST).save(zoom)
