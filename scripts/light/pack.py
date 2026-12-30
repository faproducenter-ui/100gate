# Seven layers of light -> the pictures the game loads. python scripts/light/pack.py <scene.bin.gz> <folder with layers> <out> [q: quality of WebP, 0 = lossless]
import sys, gzip, json, os, glob
import numpy as np
from PIL import Image
src, inp, out = sys.argv[1:4]; Q = int(sys.argv[4]) if len(sys.argv) > 4 else 0
os.makedirs(out, exist_ok=True); os.makedirs("src/loop/light", exist_ok=True); raw = gzip.open(src).read(); n = int.from_bytes(raw[:4], 'little'); H = json.loads(raw[4:4+n])
L = {}
for k in ('sky', 'sky_out', 'sky_in', 'lamp_a', 'lamp_b', 'lamp_c', 'lamp_in'):
    z = np.load(f'{inp}/{k}.npz'); assert str(z['hash']) == H['hash'], f'layer {k} was counted for other walls'; L[k] = (z['lm'].astype('f4'), z['air'].astype('f4'))
h, w = L['sky'][0].shape[1:3]; m = H['map']
# which texel is in the room, and how far along the corridor it lies
room = np.zeros((h, w), bool); along = np.zeros((h, w), 'f4')
for c in H['charts']:
    y, x = slice(c['y'], c['y']+c['h']), slice(c['x'], c['x']+c['w']); room[y, x] = c['zone'] == 'lecture'
    if 0 in c['ax']:
        i = c['ax'].index(0); u = np.arange(c['w'] if (i == 0) != c['turn'] else c['h']); v = c['lo'][i]+(u-m['pad'])/H['px']; along[y, x] = v[None, :] if (i == 0) != c['turn'] else v[:, None]
    else: along[y, x] = c['at']
np_grid = [int(np.prod(g['n'])) for g in H['grid']]; air_room = np.repeat(np.arange(sum(np_grid)) < np_grid[0], 6)
pick = lambda a, b, mask: np.where(mask, a, b)
# the light through the door: into the room from the corridor, out of the room into the corridor
layers = {'sky': L['sky'], 'door_sky': tuple(pick(a, b, k) for a, b, k in zip(L['sky_in'], L['sky_out'], (room[None, ..., None], air_room[:, None]))),
          'door_lamp': (L['lamp_in'][0]*room[None, ..., None], L['lamp_in'][1]*air_room[:, None]), 'a': L['lamp_a'], 'b': L['lamp_b'], 'c': L['lamp_c']}
rng = np.random.default_rng(1); lum = np.array([.25, .55, .20]); names = list(layers); head = {'hash': H['hash'], 'layers': names, 'max': {}, 'air': []}
full, share, tint = {}, {}, []
def half(a): return a.reshape(h//2, 2, w//2, 2, *a.shape[2:]).mean((1, 3))
for k in names:
    e = layers[k][0]@lum; tot = e.mean(0); mx = float(np.quantile(tot[tot > 0], .9998)); head['max'][k] = mx
    # the cube root: more steps in the dark; noise of one step instead of bands
    full[k] = np.clip(np.cbrt(np.clip(tot/mx, 0, 1))*255+(rng.random(tot.shape)-.5)*(0 if Q else 1), 0, 255).round().astype('u1')
    s = np.stack([half(q) for q in e], -1); s = s/np.maximum(s.sum(-1, keepdims=True), 1e-6); s = np.where(half(tot)[..., None] < 1e-6, 1/3, s); share[k] = (np.clip(s[..., :2], 0, 1)*255).round().astype('u1')
def green(ks):
    c = sum(layers[k][0].mean(0) for k in ks); r = c[..., 1]/np.maximum((c[..., 0]+c[..., 2])/2, 1e-6); return np.clip((half(r)-1)/.35, 0, 1)
extra = np.stack([green(['sky', 'door_sky']), green(['a', 'b', 'c', 'door_lamp']), np.clip(half(along)/24, 0, 1)], -1)
def save(name, a):
    p = f'{out}/{name}.webp'; Image.fromarray(a, 'RGB').save(p, lossless=not Q, quality=Q or 100, method=6, exact=True); print(name, a.shape, os.path.getsize(p)//1024, 'KB')
for f in glob.glob(f'{out}/*'): os.remove(f)
t = H['hash'][:4]
save(f'full1-{t}', np.stack([full['sky'], full['door_sky'], full['door_lamp']], -1)); save(f'full2-{t}', np.stack([full[k] for k in 'abc'], -1))
two = np.concatenate([share[k] for k in names], -1)
for i in range(4): save(f'side{i+1}-{t}', two[..., i*3:i*3+3])
save(f'more-{t}', (extra*255).round().astype('u1'))
# the air: mean and three axes for each layer, half floats
air = np.stack([layers[k][1]@lum for k in names]).reshape(len(names), -1, 6)
v = np.stack([air.mean(-1)*2, (air[..., 0]-air[..., 1])/2, (air[..., 2]-air[..., 3])/2, (air[..., 4]-air[..., 5])/2], -1)
v.astype('<f2').tofile(f'{out}/air-{t}.bin'); head['size'] = [w, h]; head['tag'] = t
json.dump(head, open('src/loop/light/maps.json', 'w'), indent=1); print(json.dumps(head))
print('total KB', sum(os.path.getsize(f) for f in glob.glob(f'{out}/*'))//1024)
