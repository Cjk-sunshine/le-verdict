import cv2, numpy as np, sys, os
NAMES = {'001': ['biscotte','jules','marc','mamie','leo','karim'],
         '002': ['ines','noah','bernard','zoe','lucas','diallo'],
         '003': ['theo','gaspard','helene','fabre','armand','chen'],
         '004': ['gerard','manon','dupuis','flocon','sami','elodie']}
import os.path
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for case, names in NAMES.items():
    if len(sys.argv) > 3 and case not in sys.argv[3:]: continue
    im = cv2.imread(f'{src}/{case}.jpg')
    h, w = im.shape[:2]
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    # fond bleu nuit : teinte bleue, assez sombre -> tout le reste = médaillons
    bg = cv2.inRange(hsv, (95, 60, 20), (125, 255, 140))
    fg = cv2.morphologyEx(255 - bg, cv2.MORPH_OPEN, np.ones((15, 15), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(fg)
    comps = [(stats[i], cent[i]) for i in range(1, n) if stats[i][4] > (w * h) * 0.03]
    comps = sorted(comps, key=lambda c: c[0][4], reverse=True)[:6]
    comps = sorted(comps, key=lambda c: (c[1][1] > h / 2, c[1][0]))
    assert len(comps) == 6, (case, len(comps))
    for (st, c), name in zip(comps, names):
        x, y, bw, bh = st[:4]
        cx, cy, r = x + bw / 2, y + bh / 2, max(bw, bh) / 2
        r = r * 1.0
        x0, y0 = int(max(0, cx - r)), int(max(0, cy - r)); x1, y1 = int(min(w, cx + r)), int(min(h, cy + r))
        crop = im[y0:y1, x0:x1]
        s = min(crop.shape[:2]); crop = cv2.resize(crop[:s, :s], (360, 360), interpolation=cv2.INTER_AREA)
        mask = np.zeros((360, 360), np.uint8); cv2.circle(mask, (180, 180), 178, 255, -1, cv2.LINE_AA)
        rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2BGRA); rgba[:, :, 3] = mask
        cv2.imwrite(f'{out}/{case}-{name}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 82])
        print(case, name, (x, y, bw, bh))
