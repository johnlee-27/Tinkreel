# Gives the robot and the scroll story a new accent: only the warm orange family moves, wires and chips keep their colours.
import sys, glob, os, numpy as np, cv2
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
T = {'iris': (232, .80, 1.06), 'sea': (171, .74, .92), 'rose': (345, .72, 1.04)}
def tint(a, tone):
    hue, ks, kv = T[tone]; hsv = cv2.cvtColor(a[..., :3].astype(np.float32) / 255, cv2.COLOR_RGB2HSV); h, s, v = cv2.split(hsv)
    w = np.clip((h + 4) / 8, 0, 1) * np.clip((44 - h) / 7, 0, 1); w = np.where(h > 350, np.clip((h - 350) / 6, 0, 1), w)
    w = np.maximum(w, 1 - np.clip((s - .11) / .06, 0, 1))  # the white shell loses its warm cast evenly
    warm = np.clip((s - .16) / .16, 0, 1); hh = (hue + (np.where(h > 180, h - 360, h) - 22) * .45) % 360
    out = cv2.merge([hh.astype(np.float32), (s * (.3 + (ks - .3) * warm)).astype(np.float32), np.clip(v * (1 + (kv - 1) * warm), 0, 1).astype(np.float32)])
    rgb = cv2.cvtColor(out, cv2.COLOR_HSV2RGB) * 255; w = w[..., None]; r = a.copy(); r[..., :3] = np.clip(a[..., :3] * (1 - w) + rgb * w, 0, 255); return r
def one(j):
    src, dst, tone, q = j; Image.fromarray(tint(np.array(Image.open(src).convert('RGBA')), tone)).save(dst, 'WEBP', quality=q, method=4, alpha_quality=88)
if __name__ == '__main__':
    base, out, tone = sys.argv[1:4]; os.makedirs(out, exist_ok=True); F = sorted(glob.glob(base)); J = [(f, f'{out}/{os.path.basename(f)}', tone, int(sys.argv[4]) if len(sys.argv) > 4 else 80) for f in F]
    with ProcessPoolExecutor(2) as p: list(p.map(one, J, chunksize=8))
    print(tone, len(J), sum(os.path.getsize(j[1]) for j in J) // 1024, 'KB')
