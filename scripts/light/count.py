# SPDX-License-Identifier: GPL-3.0-or-later
# Counts the light of the trial rooms with Cycles (uses bpy, therefore GPL; the pictures it makes are not covered by it).
#   blender -b --factory-startup -P scripts/light/count.py -- <scene.bin.gz> <out folder> <layer,layer> [samples] [part of the size]
# A layer is one source of light with everything else dark:
#   sky       the sky through all openings, the door of the lecture room shut
#   sky_out   the sky through the windows of the lecture room only, its door open (what falls into the corridor)
#   sky_in    the sky through everything but those windows, the door open, the hole to the store shut (what falls into the room)
#   lamp_a/b/c  a group of lamps of the corridor, the door shut
#   lamp_in   all these lamps, the door open, the hole shut
# For every texel three numbers: the light on a wall tilted three ways. For the points in the air six: along each axis.
import bpy, sys, gzip, json, os, time
import numpy as np
src, out, layers = sys.argv[sys.argv.index('--')+1:][:3]
rest = sys.argv[sys.argv.index('--')+4:]
SPP = int(rest[0]) if rest else 384
PART = float(rest[1]) if len(rest) > 1 else 1
os.makedirs(out, exist_ok=True)
raw = gzip.open(src).read(); n = int.from_bytes(raw[:4], 'little'); H = json.loads(raw[4:4+n]); o = 4+n
def take(t, c):
    global o
    a = np.frombuffer(raw, t, c, o); o += a.nbytes; return a
T, L = H['tris'], H['lit']
pos = take('<i2', T*9).reshape(-1, 3)*H['step']+np.array(H['lo'], 'f4'); tri = take('u1', T)
lpos = take('<f4', L*9).reshape(-1, 3); luv = take('<f4', L*6).reshape(-1, 2)
W, HH = int(H['map']['w']*PART), int(H['map']['h']*PART)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'; C = S.cycles
C.device = 'CPU'; C.samples = SPP; C.use_adaptive_sampling = False; C.max_bounces = 10; C.diffuse_bounces = 9; C.glossy_bounces = 0
C.transmission_bounces = 0; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 6; C.sample_clamp_direct = 0; C.use_denoising = False
# the game has y up, Blender has z up
Z = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)

def surface(name, rgb, wall=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear()
    d = N.new('ShaderNodeBsdfDiffuse'); u = N.new('ShaderNodeOutputMaterial'); K.new(d.outputs[0], u.inputs[0]); d.inputs['Color'].default_value = (*rgb, 1)
    if wall:   # oil paint below, whitewash above: the shader of the game draws it, here it is said in numbers
        g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); c = N.new('ShaderNodeMath'); c.operation = 'GREATER_THAN'; c.inputs[1].default_value = 1.67
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; ci = [i for i in x.inputs if i.type == 'RGBA']; ci[0].default_value = (.10, .15, .122, 1); ci[1].default_value = (.36, .345, .31, 1)
        K.new(g.outputs['Position'], s.inputs[0]); K.new(s.outputs[2], c.inputs[0]); K.new(c.outputs[0], x.inputs[0]); K.new([q for q in x.outputs if q.type == 'RGBA'][0], d.inputs['Color'])
    return m
KNOWN = {'inner': None, 'plaster': (.27, .26, .24), 'floor': (.13, .125, .115), 'ceil': (.27, .26, .235), 'concrete': (.22, .215, .20)}
def mesh(name, p, mats, index=None, coll=True):
    k = len(p)//3; m = bpy.data.meshes.new(name); m.vertices.add(len(p)); m.vertices.foreach_set('co', Z(p).astype('f4').ravel())
    m.loops.add(len(p)); m.loops.foreach_set('vertex_index', np.arange(len(p), dtype='i4')); m.polygons.add(k); m.polygons.foreach_set('loop_start', np.arange(k, dtype='i4')*3); m.polygons.foreach_set('loop_total', np.full(k, 3, 'i4'))
    for q in mats: m.materials.append(q)
    if index is not None: m.polygons.foreach_set('material_index', index.astype('i4'))
    m.update(); ob = bpy.data.objects.new(name, m); S.collection.objects.link(ob); return ob
mats = [surface(f"p{i}", [min(.8, max(.02, v)) for v in q['c']]) for i, q in enumerate(H['palette'])]
mesh('things', pos, mats, tri)
walls = {k: surface(k, c or (1, 1, 1), k == 'inner') for k, c in KNOWN.items()}
first = 0
for l in H['lm']: mesh('wall', lpos[first*3:(first+l['n'])*3], [walls[l['name']]]); first += l['n']
def quad(name, a, b, c, d, mat): return mesh(name, np.array([a, b, c, a, c, d], 'f4'), [mat])
def box(name, r, mat):
    (x0, x1), (y0, y1), (z0, z1) = r; v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return mesh(name, np.array([v[q] for a, b, c, d in f for q in (a, b, c, a, c, d)], 'f4'), [mat])
wood = surface('wood', (.16, .13, .10)); black = surface('black', (0, 0, 0)); ground = surface('ground', (.09, .095, .07))
h = H['house']
# the open air: ground round the house
quad('ground', (h['x0']-60, -.02, h['z0']-60), (h['x0']-60, -.02, h['z1']+60), (h['x1']+60, -.02, h['z1']+60), (h['x1']+60, -.02, h['z0']-60), ground)
for i, r in enumerate(H['shut']): box(f'shut{i}', r, wood)
door = box('door', H['door'], wood); hole = box('hole', H['hole'], black)
# black boards before the windows: of the room, and of all the rest of the house (its front beside the room, back, ends)
x = h['x0']-.75; win = quad('win', (x, -.5, 9.0), (x, -.5, 19.0), (x, 3.75, 19.0), (x, 3.75, 9.0), black)
shell = []
X0, X1, Z0, Z1, Y1 = h['x0']-.75, h['x1']+1, h['z0']-1, h['z1']+1, h['y1']+1.6
def pane(a, b, c, d): shell.append(quad('shell', a, b, c, d, black))
pane((X0, -.5, Z0), (X0, -.5, 9.0), (X0, Y1, 9.0), (X0, Y1, Z0)); pane((X0, -.5, 19.0), (X0, -.5, Z1), (X0, Y1, Z1), (X0, Y1, 19.0)); pane((X0, 3.75, 9.0), (X0, 3.75, 19.0), (X0, Y1, 19.0), (X0, Y1, 9.0))
pane((X1, -.5, Z0), (X1, -.5, Z1), (X1, Y1, Z1), (X1, Y1, Z0)); pane((X0, -.5, Z0), (X1, -.5, Z0), (X1, Y1, Z0), (X0, Y1, Z0)); pane((X0, -.5, Z1), (X1, -.5, Z1), (X1, Y1, Z1), (X0, Y1, Z1)); pane((X0, Y1, Z0), (X1, Y1, Z0), (X1, Y1, Z1), (X0, Y1, Z1))
# lamps
glow = bpy.data.materials.new('glow'); glow.use_nodes = True; N = glow.node_tree.nodes; K = glow.node_tree.links; N.clear(); e = N.new('ShaderNodeEmission'); e.inputs[1].default_value = 22; u = N.new('ShaderNodeOutputMaterial'); K.new(e.outputs[0], u.inputs[0])
lamps = {k: [box('lamp'+k, r, glow) for r in v] for k, v in H['lamps'].items()}
# the sky of a dull day: three times brighter overhead than at the edge; a flat open place gets exactly 1
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True; N = world.node_tree.nodes; K = world.node_tree.links; N.clear()
tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY_ADD'; m1.inputs[1].default_value = 2*3/7; m1.inputs[2].default_value = 3/7; cl = N.new('ShaderNodeMath'); cl.operation = 'MAXIMUM'; cl.inputs[1].default_value = .1
bg = N.new('ShaderNodeBackground'); wo = N.new('ShaderNodeOutputWorld'); K.new(tc.outputs['Generated'], sx.inputs[0]); K.new(sx.outputs[2], m1.inputs[0]); K.new(m1.outputs[0], cl.inputs[0]); K.new(cl.outputs[0], bg.inputs[1]); K.new(bg.outputs[0], wo.inputs[0])
world.cycles.sampling_method = 'MANUAL'; world.cycles.sample_map_resolution = 256

# --- what the light is measured on: a second skin 1.5 mm before the walls that nothing else can see
def measuring(name, p, uv, bend, normal_of):
    ob = mesh(name, p, [bend]); l = ob.data.uv_layers.new(name='uvl'); l.data.foreach_set('uv', np.asarray(uv, 'f4').ravel()); a = ob.data.attributes.new('bent', 'FLOAT_VECTOR', 'POINT')
    # (a thing nothing at all can see is left out of the count, so the camera, which does not exist here, may)
    for k in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(ob, 'visible_'+k, False)
    return ob
bend = bpy.data.materials.new('bend'); bend.use_nodes = True; N = bend.node_tree.nodes; K = bend.node_tree.links; N.clear()
at = N.new('ShaderNodeAttribute'); at.attribute_name = 'bent'; df = N.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (1, 1, 1, 1); uo = N.new('ShaderNodeOutputMaterial'); K.new(at.outputs['Vector'], df.inputs['Normal']); K.new(df.outputs[0], uo.inputs[0])
im = N.new('ShaderNodeTexImage'); N.active = im; im.select = True
t = lpos.reshape(-1, 3, 3); nrm = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); nrm = np.repeat(nrm, 3, 0)
skin = measuring('skin', lpos+nrm*.0015, luv, bend, None)
up = np.abs(nrm[:, 1:2]) > .5; tt = np.where(up, (1., 0, 0), (0, 1., 0)); ss = np.cross(nrm, tt)
BENT = [nrm*.57735+tt*.81650, nrm*.57735-tt*.40825+ss*.70711, nrm*.57735-tt*.40825-ss*.70711]
# the points in the air: six flakes round each, one texel for a flake
PW = 128; flakes, fuv, fn = [], [], []; count = 0
for g in H['grid']:
    for k in range(g['n'][2]):
        for j in range(g['n'][1]):
            for i in range(g['n'][0]):
                c = np.array([g['lo'][a]+g['size'][a]*q/(g['n'][a]-1) for a, q in enumerate((i, j, k))])
                for a in range(3):
                    for s in (1, -1):
                        d = np.zeros(3); d[a] = s; b1 = np.roll(d, 1)*.004; b2 = np.cross(d, b1); p = c+d*.006
                        q = [p-b1-b2, p+b1-b2, p+b1+b2, p-b1+b2]; tx, ty = count % PW, count//PW; w = [(tx, ty), (tx+1, ty), (tx+1, ty+1), (tx, ty+1)]
                        for v in (0, 1, 2, 0, 2, 3): flakes.append(q[v]); fuv.append(w[v]); fn.append(d)
                        count += 1
PH = -(-count//PW); fuv = np.array(fuv, 'f4')/(PW, PH); fn = np.array(fn, 'f4'); air = measuring('air', np.array(flakes, 'f4'), fuv, bend, None)

def bake(ob, w, hh, bent, spp):
    img = bpy.data.images.new('b', w, hh, float_buffer=True, alpha=True); im.image = img
    ob.data.attributes['bent'].data.foreach_set('vector', Z(bent).astype('f4').ravel()); ob.data.update()
    C.samples = spp; S.render.bake.margin = 0; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; ob.data.uv_layers.active_index = 0
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    a = np.empty(w*hh*4, 'f4'); img.pixels.foreach_get(a); bpy.data.images.remove(img); return a.reshape(hh, w, 4)

# texels that lie inside a wall, a beam or a sill have no light of their own: they take it from their neighbours, or a dark line would creep out of every corner
def valid(w, hh):
    m = H['map']; v = np.zeros((m['h'], m['w']), bool); sol = np.array(H['solids'])
    for c in H['charts']:
        x, y = np.meshgrid(np.arange(c['x'], c['x']+c['w']), np.arange(c['y'], c['y']+c['h'])); a, b = (x-c['x']-m['pad'])/H['px'], (y-c['y']-m['pad'])/H['px']
        if c['turn']: a, b = b, a
        p = np.zeros(x.shape+(3,)); p[..., c['ax'][0]] = a+c['lo'][0]; p[..., c['ax'][1]] = b+c['lo'][1]; p[..., c['k']] = c['at']+c['n']*.01
        # the outermost row lies on the very edge, where the light of the next room creeps in: it is taken from the row beside it
        e = .4/H['px']; ok = (a > e) & (b > e) & (a < c['hi'][0]-c['lo'][0]-e) & (b < c['hi'][1]-c['lo'][1]-e)
        for s in sol: ok &= ~((p[..., 0] > s[0]) & (p[..., 0] < s[1]) & (p[..., 1] > s[2]) & (p[..., 1] < s[3]) & (p[..., 2] > s[4]) & (p[..., 2] < s[5]))
        v[y, x] = ok
    return v if (w, hh) == (m['w'], m['h']) else v[(np.arange(hh)*m['h']//hh)[:, None], np.arange(w)*m['w']//w]
OK = valid(W, HH)
def fill(a, ok, n=12):
    a = a*ok[..., None]; w = ok.astype('f4')
    for _ in range(n):
        s = np.zeros_like(a); k = np.zeros_like(w)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): s += np.roll(a, (dy, dx), (0, 1)); k += np.roll(w, (dy, dx), (0, 1))
        new = (w == 0) & (k > 0); a[new] = s[new]/k[new][:, None]; w[new] = 1
    return a
def whole(a): return fill(a, OK & (a[..., 3] > .5))
def clean(a):
    # the denoiser of Blender lives in its compositor
    hh, w = a.shape[:2]; d = bpy.data.scenes.new('d'); d.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); d.collection.objects.link(d.camera); d.render.resolution_x, d.render.resolution_y, d.render.resolution_percentage = w, hh, 100
    f = d.render.image_settings; f.file_format = 'OPEN_EXR'; f.color_depth = '32'; d.view_settings.view_transform = 'Raw'; path = os.path.abspath(f'{out}/clean-{layers.split(",")[0]}.exr'); d.render.filepath = path
    img = bpy.data.images.new('n', w, hh, float_buffer=True, alpha=True, is_data=True); q = np.ones((hh, w, 4), 'f4'); q[..., :3] = a[..., :3]; img.pixels.foreach_set(q.ravel()); img.update()
    d.use_nodes = True; t = d.node_tree; t.nodes.clear(); i = t.nodes.new('CompositorNodeImage'); i.image = img; n = t.nodes.new('CompositorNodeDenoise'); o = t.nodes.new('CompositorNodeComposite'); t.links.new(i.outputs[0], n.inputs[0]); t.links.new(n.outputs[0], o.inputs[0])
    bpy.ops.render.render(write_still=True, scene=d.name); r = bpy.data.images.load(path); r.colorspace_settings.name = 'Non-Color'; b = np.empty(w*hh*4, 'f4'); r.pixels.foreach_get(b); b = b.reshape(hh, w, 4)
    for x in (img, r): bpy.data.images.remove(x)
    bpy.data.scenes.remove(d); os.remove(path); print('  clean: mean', float(a[..., :3][OK].mean()), '->', float(b[..., :3][OK].mean()), flush=True); return np.maximum(b, 0)

PLAN = {'sky': (1, '', 0, 0), 'sky_out': (1, '', 1, 1), 'sky_in': (1, '', 1, 2), 'lamp_a': (0, 'a', 0, 0), 'lamp_b': (0, 'b', 0, 0), 'lamp_c': (0, 'c', 0, 0), 'lamp_in': (0, 'abc', 1, 2)}
for name in layers.split(','):
    sky, on, opened, how = PLAN[name]; t0 = time.time()
    bg.inputs[0].default_value = (sky, sky, sky, 1)
    for k, l in lamps.items():
        for q in l: q.hide_render = k not in on
    door.hide_render = bool(opened); hole.hide_render = how != 2; win.hide_render = how != 2 or not sky
    for q in shell: q.hide_render = how != 1
    air.hide_render = skin.hide_render = False
    lm = np.stack([clean(whole(bake(skin, W, HH, b, SPP))) for b in BENT]).astype('f2')[..., :3]; t1 = time.time()
    pv = bake(air, PW, PH, fn, SPP*4).astype('f2')
    np.savez_compressed(f'{out}/{name}.npz', lm=lm, air=pv[..., :3].reshape(-1, 3)[:count], hash=H['hash'])
    print('LAYER', name, 'mean', float(lm[..., :3].mean()), 'max', float(lm[..., :3].max()), 'seconds', round(t1-t0), round(time.time()-t1), flush=True)
print('BUILT')
