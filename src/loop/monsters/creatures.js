/**
 * Two creatures for 100GATE: the Gaunt one (monster.glb) and the One who stands (ghost.glb).
 * Nothing is imported here: THREE and RAPIER are handed over by the game, so there is only one copy of each.
 * Units are metres, Y is up, both models look along +Z. Every bone rests with zero rotation.
 */
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (k, dt) => 1 - Math.exp(-k * dt);
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a, b) => a + Math.random() * (b - a);

/** What both creatures share: bones by name, clips with cross-fades, turning a bone about the axes of the model. */
class Creature {
  constructor(THREE, gltf) {
    this.T = THREE; this.root = new THREE.Group(); this.model = gltf.scene; this.root.add(this.model); this.bones = {}; this.meshes = [];
    this.model.traverse(o => { if (o.isBone) { this.bones[o.name] = o; o.userData.rest = o.position.clone(); } if (o.isSkinnedMesh) { this.meshes.push(o); o.frustumCulled = false; } });
    this.near = this.meshes.find(m => !/far/.test(m.name)); this.far = this.meshes.find(m => /far/.test(m.name)); if (this.far) this.far.visible = false;
    this.mixer = new THREE.AnimationMixer(this.model); this.clips = {}; for (const c of gltf.animations) { const a = this.mixer.clipAction(c); a.userData = c.userData || {}; this.clips[c.name] = a; }
    this.now = null; this.name = ''; const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(); this.v = [V(), V(), V(), V(), V(), V(), V()]; this.q = [Q(), Q(), Q(), Q(), Q()];
  }
  /** play('walk'), play('attack', {once:true, then:'idle'}) */
  play(name, { fade = .25, once = false, then = null, speed = 1, from = 0 } = {}) {
    const a = this.clips[name]; if (!a) return; if (this.now === a && !once) { a.timeScale = speed; return; }
    const b = this.now; a.reset(); a.time = from; a.timeScale = speed; a.setLoop(once ? this.T.LoopOnce : this.T.LoopRepeat, Infinity); a.clampWhenFinished = true; a.enabled = true; a.play();
    if (b && b !== a) a.crossFadeFrom(b, fade, false); else a.setEffectiveWeight(1); this.now = a; this.name = name; clearTimeout(this._t); this.next = once && then ? then : null;
  }
  /** three.js writes a bone only when its key changes, so what was added on top last frame is taken off first */
  tick(dt) {
    this.pure ??= Object.values(this.bones).map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone() })); for (const o of this.pure) { o.b.quaternion.copy(o.q); o.b.position.copy(o.p); } this.mixer.update(dt); for (const o of this.pure) { o.q.copy(o.b.quaternion); o.p.copy(o.b.position); }
    const a = this.now; if (a && this.next && a.time >= a.getClip().duration - .22) { const n = this.next; this.next = null; this.play(n, { fade: .3 }); } }
  /** turn a bone by q given in the axes of the whole model */
  turn(bone, q) { const P = this.q[4]; bone.parent.getWorldQuaternion(P); this.root.getWorldQuaternion(this.q[3]); P.premultiply(this.q[3].invert()); bone.quaternion.premultiply(P).premultiply(q).premultiply(P.invert()); }
  detail(camera, far = 12) { if (!this.far) return; const d = camera.getWorldPosition(this.v[0]).distanceTo(this.root.position), f = this.far.visible ? d > far - 1 : d > far + 1; this.far.visible = f; this.near.visible = !f; }
  /** the head follows a point, never further than a neck can turn */
  look(dt, target, { yaw = 65, pitch = 32, weight = 1, speed = 5 } = {}) {
    const h = this.bones.head, n = this.bones.neck_01, T = this.T, a = this.v[0], b = this.v[1], q = this.q[0]; this.ly ??= 0; this.lp ??= 0; let wy = 0, wp = 0;
    if (target && weight > 0) {
      this.root.updateMatrixWorld(true); a.copy(target); this.root.worldToLocal(a); b.setFromMatrixPosition(h.matrixWorld); this.root.worldToLocal(b); a.sub(b).normalize(); h.getWorldQuaternion(q); this.root.getWorldQuaternion(this.q[1]); q.premultiply(this.q[1].invert()); b.set(0, 0, 1).applyQuaternion(q);
      const ang = v => [Math.atan2(v.x, v.z), Math.asin(clamp(v.y, -1, 1))], [ty, tp] = ang(a), [cy, cp] = ang(b); let d = ty - cy; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(ty) < 125 * D2R) { wy = clamp(d, -yaw * D2R, yaw * D2R) * weight; wp = clamp(cp - tp, -pitch * D2R, pitch * D2R) * weight; }
    }
    const k = damp(speed, dt); this.ly += (wy - this.ly) * k; this.lp += (wp - this.lp) * k; if (Math.abs(this.ly) + Math.abs(this.lp) < 1e-4) return;
    for (const [bn, w] of [[n, .4], [h, .6]]) { this.q[2].setFromEuler(new T.Euler(this.lp * w, this.ly * w, 0, 'YXZ')); this.turn(bn, this.q[2]); }
  }
  dispose() { this.root.removeFromParent(); this.mixer.stopAllAction(); for (const m of this.meshes) { m.geometry.dispose(); for (const x of [].concat(m.material)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) x[k]?.dispose(); x.dispose(); } } }
}

/** bone, where it ends, thickness, weight in kg, part it hangs on, kind of joint, limits in degrees */
const PARTS = [
  ['pelvis', 'spine_01', .115, 9, null], ['spine_01', 'spine_03', .085, 5, 'pelvis', 'ball', 32], ['spine_03', 'neck_01', .135, 13, 'spine_01', 'ball', 28], ['head', null, .105, 4.5, 'spine_03', 'ball', 50],
  ...['l', 'r'].flatMap(s => [[`upperarm_${s}`, `lowerarm_${s}`, .036, 2, 'spine_03', 'ball', 105], [`lowerarm_${s}`, `hand_${s}`, .030, 1.4, `upperarm_${s}`, 'hinge', [-25, 115]], [`hand_${s}`, `middle_02_${s}`, .030, .6, `lowerarm_${s}`, 'ball', 55],
    [`thigh_${s}`, `calf_${s}`, .055, 6, 'pelvis', 'ball', 95], [`calf_${s}`, `foot_${s}`, .042, 3.4, `thigh_${s}`, 'hinge', [-4, 135]], [`foot_${s}`, `ball_${s}`, .034, 1.1, `calf_${s}`, 'ball', 42]])];

export class Monster extends Creature {
  /** ground(x, z, y) gives the height of the floor under a point; groups are Rapier collision groups */
  constructor(THREE, gltf, { RAPIER = null, world = null, ground = () => 0, groups = 0x0002ffff, prepare = null } = {}) {
    super(THREE, gltf); Object.assign(this, { R: RAPIER, w: world, ground, groups }); this.speed = 0; this.flinch = new THREE.Vector3(); this.flv = new THREE.Vector3(); this.mode = 'alive'; this.sink = 0; this.lift = { l: 0, r: 0 };
    for (const m of this.meshes) { m.castShadow = m.receiveShadow = true; } prepare?.(this.near.material); this.play('idle');
  }
  /** walking animation that matches the real speed: feet do not slide */
  locomote(v, dt) {
    this.speed += (v - this.speed) * damp(7, dt); const s = this.speed; if (this.next || this.mode !== 'alive') return;
    if (s < .12) this.play('idle', { fade: .35 }); else if (s < (this.name === 'run' ? 1.9 : 2.3)) this.play('walk', { speed: clamp(s / 1.05, .5, 1.9) }); else this.play('run', { speed: clamp(s / 3.9, .65, 1.25), fade: .2 });
  }
  /** a push that does not knock him over; dir is in the world */
  hit(dir, power = 1) { const d = this.v[0].copy(dir).applyQuaternion(this.q[0].copy(this.root.quaternion).invert()); this.flv.x += d.z * 7 * power; this.flv.z -= d.x * 7 * power; this.flv.y += rnd(-2, 2) * power; }
  update(dt, { target = null, camera = null, attention = 1 } = {}) {
    dt = Math.min(dt, .05); if (camera) this.detail(camera); if (this.mode === 'fallen') return this.follow(dt);
    this.tick(dt); const sk = /attack|scream|weak/.test(this.name) ? .15 : 1; this.look(dt, target, { weight: attention * sk });
    // flinch: a stiff spring through the back
    const f = this.flinch, v = this.flv, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { v.addScaledVector(f, -120 * h).multiplyScalar(1 - 11 * h); f.addScaledVector(v, h); } f.clampLength(0, .7);
    if (f.lengthSq() > 1e-6) for (const [b, k] of [['spine_02', .35], ['spine_03', .4], ['head', -.35]]) this.turn(this.bones[b], this.q[2].setFromEuler(new this.T.Euler(f.x * k, f.y * k, f.z * k)));
    this.feet(dt); if (this.mode === 'rising') this.rise(dt); if (this.w) this.remember(dt);
  }
  /** both feet find the floor: stairs, thresholds, rubble */
  feet(dt) {
    if (this.now === this.clips.attack || this.mode === 'rising') return; const T = this.T, B = this.bones, ry = this.root.position.y; this.root.updateMatrixWorld(true); const off = {}; let low = 0;
    for (const s of ['l', 'r']) { const p = this.v[s === 'l' ? 0 : 1].setFromMatrixPosition(B[`foot_${s}`].matrixWorld), g = this.ground(p.x, p.z, ry); let d = g == null ? 0 : clamp(g - ry, -.35, .35); this.lift[s] += (d - this.lift[s]) * damp(14, dt); off[s] = this.lift[s]; low = Math.min(low, off[s]); }
    this.sink += (low - this.sink) * damp(10, dt); if (Math.abs(off.l) + Math.abs(off.r) < .004 && Math.abs(this.sink) < .003) return;
    const want = {}; for (const s of ['l', 'r']) { want[s] = this.v[s === 'l' ? 0 : 1].clone(); want[s].y += off[s]; } B.pelvis.position.y += this.sink; this.root.updateMatrixWorld(true);
    for (const s of ['l', 'r']) this.reach(B[`thigh_${s}`], B[`calf_${s}`], B[`foot_${s}`], want[s]);
  }
  /** two bones reach a point; the middle joint keeps its side */
  reach(a, b, c, goal) {
    const V = this.v, A = V[2].setFromMatrixPosition(a.matrixWorld), M = V[3].setFromMatrixPosition(b.matrixWorld), E = V[4].setFromMatrixPosition(c.matrixWorld), Q = this.q[2], keep = c.getWorldQuaternion(new this.T.Quaternion());
    const l1 = A.distanceTo(M), l2 = M.distanceTo(E), dir = V[5].copy(goal).sub(A), L = clamp(dir.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .999); dir.normalize(); const pole = V[6].copy(M).sub(A); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-8) pole.set(0, 0, 1).applyQuaternion(this.root.quaternion); pole.normalize();
    const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), K = A.clone().addScaledVector(dir, ca * l1).addScaledVector(pole, sa * l1), G = A.clone().addScaledVector(dir, L), wt = (bone, from, to) => { Q.setFromUnitVectors(from.normalize(), to.normalize()); const P = bone.parent.getWorldQuaternion(this.q[4]); bone.quaternion.premultiply(P).premultiply(Q).premultiply(P.invert()); bone.updateMatrixWorld(true); };
    wt(a, M.clone().sub(A), K.clone().sub(A)); M.setFromMatrixPosition(b.matrixWorld); E.setFromMatrixPosition(c.matrixWorld); wt(b, E.clone().sub(M), G.sub(M)); c.quaternion.copy(keep).premultiply(b.getWorldQuaternion(this.q[4]).invert()); c.updateMatrixWorld(true);
  }
  /** speed of every joint, so that a fall begins with the movement he already had */
  remember(dt) { this.vel ??= {}; this.root.updateMatrixWorld(true); for (const [b] of PARTS) { const p = this.v[0].setFromMatrixPosition(this.bones[b].matrixWorld), o = this.vel[b] ??= { p: p.clone(), v: p.clone().set(0, 0, 0) }; if (dt > 1e-4) o.v.lerp(this.v[1].copy(p).sub(o.p).divideScalar(dt).clampLength(0, 7), .5); o.p.copy(p); } }

  /** real fall: sixteen bodies, joints with limits, weight of a dried body. push = {dir, power, at} */
  fall(push = null) {
    if (!this.w || this.mode === 'fallen') return false; const { R, w, T, bones: B } = this; this.root.updateMatrixWorld(true); this.parts = {}; this.joints = []; this.straps = []; const p = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const Q = () => new T.Quaternion(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    for (const [n, to, r, kg, dad, kind, lim] of PARTS) {
      const bone = B[n]; bone.matrixWorld.decompose(p, q, this.v[6]); const v0 = this.vel?.[n]?.v, D = dad && this.parts[dad]; const seg = n === 'head' ? V(0, .10, .03) : this.path(bone, to), rot = q.clone(), P = this.parts[n] = { bone, kg, c: Q() }; let ax = null, flex = 0;
      if (kind === 'hinge') { // elbow and knee: the axis is taken from the bend he has right now, both halves share it
        const dq = D.rb.rotation(), da = Q().copy(dq).multiply(D.c), u0 = this.path(D.bone, n).normalize(), h0 = seg.clone().normalize(), rest = u0.clone().cross(h0).normalize().applyQuaternion(da), u = u0.applyQuaternion(da), h = h0.applyQuaternion(q), w0 = u.clone().cross(h); flex = Math.atan2(w0.length(), u.dot(h)); const good = w0.length() > .12 && w0.normalize().dot(rest) > -.2; ax = good ? w0 : rest.addScaledVector(u, -rest.dot(u)).normalize(); if (!good) flex = Math.atan2(u.clone().cross(h).dot(ax), u.dot(h));
        ax.applyQuaternion(Q().copy(dq).invert()); rot.copy(dq).multiply(Q().setFromAxisAngle(ax, flex)); P.c.copy(rot).invert().multiply(q); seg.applyQuaternion(P.c);
      }
      const rb = P.rb = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(rot).setLinvel(v0?.x || 0, v0?.y || 0, v0?.z || 0).setLinearDamping(.12).setAngularDamping(1.4).setCcdEnabled(true)); rb.setAdditionalSolverIterations?.(10); const len = seg.length(); const half = Math.max(.005, len / 2 - (n === 'head' ? .05 : r * .55));
      const cd = (n === 'pelvis' ? R.ColliderDesc.cuboid(.13, .085, .085) : R.ColliderDesc.capsule(half, r)).setMass(kg).setFriction(.95).setRestitution(.02).setCollisionGroups(this.groups).setTranslation(seg.x / 2, seg.y / 2, seg.z / 2); if (n !== 'pelvis') cd.setRotation(Q().setFromUnitVectors(up, seg.clone().normalize())); w.createCollider(cd, rb);
      if (D) {
        const a = this.path(D.bone, n).applyQuaternion(D.c), J = kind === 'hinge' ? w.createImpulseJoint(R.JointData.revolute(a, V(), ax), D.rb, rb, true) : w.createImpulseJoint(R.JointData.spherical(a, V()), D.rb, rb, true); if (kind === 'hinge') J.setLimits(Math.min(lim[0] * D2R, flex - .02), Math.max(lim[1] * D2R, flex + .02));
        J.setContactsEnabled(false); this.joints.push({ J, a: D, b: P, lim: kind === 'ball' ? lim : 0 });
        // a short strap between two points beside the joint stops it at its limit: one for the swing, one for the twist.
        // Rapier 0.17 measures a rope along each axis apart, so a strap lets go up to 1.7 times its length: hence .64
        if (kind === 'ball') { const s0 = seg.clone().normalize(), side = Math.abs(s0.x) < .7 ? V(1, 0, 0) : V(0, 1, 0); side.addScaledVector(s0, -side.dot(s0)).normalize(); const L = .13, dq = D.rb.rotation(); for (const [d, g] of [[s0, lim], [side, Math.min(lim, n.startsWith('upperarm') ? 80 : 45)]]) { const pa = d.clone().multiplyScalar(L), pb = pa.clone(); pa.applyQuaternion(D.c).add(a); const gap = pa.clone().applyQuaternion(dq).add(D.rb.translation()).distanceTo(pb.clone().applyQuaternion(rot).add(p)); const Z = w.createImpulseJoint(R.JointData.rope(Math.max(2 * L * Math.sin(Math.min(g, 170) * D2R / 2) * .64, gap * .85), pa, pb), D.rb, rb, true); Z.setContactsEnabled(false); this.straps.push(Z); } }
      }
    }
    if (push) { const at = this.parts[push.at || 'spine_03'], d = this.v[0].copy(push.dir).normalize().multiplyScalar(push.power ?? 60); at.rb.applyImpulse({ x: d.x, y: d.y + (push.up ?? 12), z: d.z }, true); }
    this.mode = 'fallen'; this.still = 0; this.down = 0; this.film = []; this.lastShot = 1; this.idx = Object.fromEntries(PARTS.map(([n], i) => [n, i])); this.shot(); return true;
  }
  shot() { const f = { p: this.bones.pelvis.position.toArray(), q: new Float32Array(PARTS.length * 4) }; PARTS.forEach(([n], i) => this.bones[n].quaternion.toArray(f.q, i * 4)); this.film.push(f); }
  /** vector from a bone to a joint further down, in the axes of the bone at rest */
  path(bone, name) { const v = new this.T.Vector3(); let o = this.bones[name]; while (o && o !== bone) { v.add(o.userData.rest); o = o.parent; } return v.multiplyScalar(this.root.scale.x); }
  /** call once for every step of the physics: nothing may fly apart */
  limits() { if (this.mode !== 'fallen') return; for (const n in this.parts) { const b = this.parts[n].rb, v = b.linvel(), g = b.angvel(), s = Math.hypot(v.x, v.y, v.z), t = Math.hypot(g.x, g.y, g.z); if (s > 9) b.setLinvel({ x: v.x * 9 / s, y: v.y * 9 / s, z: v.z * 9 / s }, true); if (t > 18) b.setAngvel({ x: g.x * 18 / t, y: g.y * 18 / t, z: g.z * 18 / t }, true); } }
  follow(dt) {
    const { T, parts } = this, P = new T.Quaternion(); let e = 0; this.root.updateMatrixWorld(true);
    for (const [n] of PARTS) { const { rb, bone } = parts[n], t = rb.translation(), r = rb.rotation(), v = rb.linvel(); e = Math.max(e, Math.hypot(v.x, v.y, v.z)); if (n === 'pelvis') { bone.position.copy(t); bone.parent.worldToLocal(bone.position); } bone.parent.getWorldQuaternion(P).invert(); bone.quaternion.copy(r).multiply(parts[n].c).premultiply(P); bone.updateMatrixWorld(true); }
    const j = this.bones.jaw; j.quaternion.slerp(this.q[0].setFromAxisAngle(this.v[0].set(1, 0, 0), 24 * D2R), damp(5, dt)); this.down += dt; if (this.down > 1.6) { const d = Math.min(6, (this.down - 1.6) * 2.4); for (const n in parts) { parts[n].rb.setAngularDamping(1.4 + d); parts[n].rb.setLinearDamping(.12 + d * .5); } } this.lastShot += dt; if (this.lastShot >= 1 / 30 && e > .15 && this.film.length < 240) { this.lastShot %= 1 / 30; this.shot(); } this.still = e < .12 ? this.still + dt : 0; if (this.still > .5 && !this.asleep) { this.asleep = true; } if (e > .3) this.asleep = false;
  }
  /** gets up like a tape run backwards: the very same fall, from the end to the start. Nobody rises like that, and that is the point */
  stand({ time = null, clip = 'idle' } = {}) {
    if (this.mode !== 'fallen') return; this.sweep(); const n = this.film.length; this.back = { t: 0, T: time ?? clamp(n / 30 / 1.1, .5, 2.4) }; this.mode = 'rising'; this.asleep = false; this.flinch.set(0, 0, 0); this.flv.set(0, 0, 0); this.held = {}; for (const b in this.bones) this.held[b] = this.bones[b].quaternion.clone(); this.play(clip, { fade: 0 });
  }
  rise(dt) {
    const r = this.back, F = this.film, B = this.bones; r.t += dt / r.T; const u = r.t, n = F.length - 1; if (u >= 1 || n < 1) { this.mode = 'alive'; this.film = null; this.back = null; return; }
    // two short jerks first, then it runs, slowing down at the end
    const jerk = u < .16 ? .05 * Math.max(0, Math.sin(u / .16 * Math.PI * 2)) : 0, x = clamp((1 - smooth(.12, .98, u) - jerk) * n, 0, n), i = Math.floor(x), f = x - i, a = F[i], b = F[Math.min(n, i + 1)], w = smooth(.70, 1, u), q = this.q[0], g = this.q[1];
    for (const m in B) { const k = this.idx[m]; if (k === undefined) q.copy(this.held[m]); else { q.fromArray(a.q, k * 4); g.fromArray(b.q, k * 4); q.slerp(g, f); } B[m].quaternion.copy(q.slerp(B[m].quaternion, w)); }
    const p = this.v[0].fromArray(a.p).lerp(this.v[1].fromArray(b.p), f); B.pelvis.position.copy(p.lerp(this.v[1].copy(B.pelvis.position), w));
  }
  sweep() { if (!this.parts) return; for (const J of this.straps) this.w.removeImpulseJoint(J, false); for (const { J } of this.joints) this.w.removeImpulseJoint(J, false); this.straps = []; for (const n in this.parts) this.w.removeRigidBody(this.parts[n].rb); this.parts = null; this.joints = []; }
  dispose() { if (this.w) this.sweep(); super.dispose(); }
}

/** Hanging cloth: chains of bones that lag, swing and do not pass through the legs. */
class Strands {
  constructor(THREE, creature, chains) {
    this.T = THREE; this.c = creature; const V = () => new THREE.Vector3(); this.t = [V(), V(), V(), V()]; this.q = new THREE.Quaternion(); this.P = new THREE.Quaternion(); this.list = [];
    for (const [name, n, hold] of chains) { const b = []; for (let i = 1; i <= n; i++) if (creature.bones[`${name}_${i}`]) b.push(creature.bones[`${name}_${i}`]); if (!b.length) continue; const len = b.map((x, i) => b[i + 1] ? b[i + 1].userData.rest.clone() : b[i].userData.rest.clone().multiplyScalar(i ? 1 : .8)); this.list.push({ b, len, hold, p: b.map(V), o: b.map(V), ph: Math.random() * 9 }); }
    this.caps = [['thigh_l', 'calf_l', .085], ['thigh_r', 'calf_r', .085], ['calf_l', 'foot_l', .062], ['calf_r', 'foot_r', .062], ['spine_01', 'spine_03', .12]].map(([a, b, r]) => ({ a: creature.bones[a], b: creature.bones[b], r, A: V(), B: V() })); this.fresh = true; this.tight = 1; this.wind = new THREE.Vector3();
  }
  reset() { this.fresh = true; }
  update(dt, time) {
    const { t: [a, d, g, u], q, P } = this, T = this.T; dt = Math.min(dt, .033); this.c.root.updateMatrixWorld(true); for (const k of this.caps) { k.A.setFromMatrixPosition(k.a.matrixWorld); k.B.setFromMatrixPosition(k.b.matrixWorld); }
    for (const S of this.list) { S.w ??= S.b.map(() => new T.Quaternion()); S.b.forEach((b, i) => b.getWorldQuaternion(S.w[i])); // where the clip wants every link, before anything swings
     for (let i = 0; i < S.b.length; i++) {
      const bone = S.b[i], p = S.p[i], o = S.o[i]; bone.quaternion.copy(bone.parent.getWorldQuaternion(P).invert()).multiply(S.w[i]); bone.updateMatrixWorld(true); a.setFromMatrixPosition(bone.matrixWorld); g.copy(S.len[i]).applyMatrix4(bone.matrixWorld); if (this.fresh) { p.copy(g); o.copy(g); }
      d.copy(p).sub(o).multiplyScalar(Math.exp(-3.2 * dt)); d.clampLength(0, .12); o.copy(p); p.add(d); const W = Math.sin(time * 1.3 + S.ph + i * .8) * .5 + Math.sin(time * 2.9 + S.ph * 2 + i) * .3; p.x += (this.wind.x + W * .05) * dt * dt * 6; p.z += (this.wind.z + W * .04) * dt * dt * 6; p.y -= 2.2 * dt * dt; p.lerp(g, damp(S.hold * this.tight * (1 - i * .12), dt));
      for (const k of this.caps) { u.copy(k.B).sub(k.A); const s = clamp(d.copy(p).sub(k.A).dot(u) / u.lengthSq(), 0, 1); u.multiplyScalar(s).add(k.A); d.copy(p).sub(u); const l = d.length(); if (l < k.r && l > 1e-5) p.addScaledVector(d, (k.r - l) / l * .6); }
      const L = S.len[i].length() * this.c.root.scale.x; d.copy(p).sub(a).setLength(L); p.copy(a).add(d); g.sub(a).normalize(); d.normalize(); q.setFromUnitVectors(g, d); bone.parent.getWorldQuaternion(P); bone.quaternion.premultiply(P).premultiply(q).premultiply(P.invert()); bone.updateMatrixWorld(true);
    } }
    this.fresh = false;
  }
}

export class Ghost extends Creature {
  /** prepare(material): the game's own additions to the shader (fog, rain, lamp). They stay, the ghost comes on top of them */
  constructor(THREE, gltf, { prepare = null } = {}) {
    super(THREE, gltf); this.u = { uFade: { value: 0 }, uLine: { value: 1 }, uTear: { value: 0 }, gTime: { value: 0 }, uBase: { value: 0 }, uTall: { value: 1.75 } }; this.seed = Math.random() * 100;
    const base = this.near.material; const skin = m => { prepare?.(m); const own = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey.call(m) : ''; m.onBeforeCompile = (s, r) => { own?.call(m, s, r); this.shade(s); }; m.customProgramCacheKey = () => key + 'ghost1'; return m; };
    for (const m of [...this.meshes]) {
      m.castShadow = false; m.receiveShadow = true; const body = skin(base.clone()); Object.assign(body, { transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0, forceSinglePass: true }); m.material = body; m.renderOrder = 11;
      // the nearest surface is written first, so the inside of the body never shows through
      const veil = skin(base.clone()); Object.assign(veil, { transparent: true, colorWrite: false, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, forceSinglePass: true }); const p = new THREE.SkinnedMesh(m.geometry, veil); p.bind(m.skeleton, m.bindMatrix); p.frustumCulled = false; p.renderOrder = 10; p.name = m.name + '_veil'; m.add(p); m.userData.veil = p;
    }
    base.dispose(); this.cloth = new Strands(THREE, this, [['front', 5, 5], ['left', 3, 7], ['right', 3, 7], ['back', 3, 7], ['hemf', 2, 8], ['hemb', 2, 8]]); this.fade = 0; this.want = 0; this.rate = 2; this.unrest = 0; this.root.visible = false; this.play('stand'); this.time = 0; this.drop = 0;
  }
  shade(s) {
    Object.assign(s.uniforms, this.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform float uTear,gTime,uBase;varying float vTall;varying vec3 vW;float h1(float n){return fract(sin(n*91.7)*4375.5);}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{vec4 gw=modelMatrix*vec4(transformed,1.);vW=gw.xyz;vTall=gw.y-uBase;float k=floor(gw.y*26.+gTime*9.),f=floor(gTime*22.);float j=step(.72,h1(k+f*3.1))*(h1(k*1.7+f)-.5);mvPosition.x+=(j*.34+sin(gw.y*60.+gTime*70.)*.006)*uTear;gl_Position=projectionMatrix*mvPosition;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uFade,uLine,uTear,gTime,uTall;varying float vTall;varying vec3 vW;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <alphatest_fragment>', `if(diffuseColor.a<.5)discard;{float g=n3(vW*vec3(9.,5.,9.)+vec3(0.,-gTime*.35,0.))*.65+n3(vW*31.)*.35;if(g>uFade*1.18+.02)discard;}`)
      .replace('#include <opaque_fragment>', `{float r=1.-abs(dot(normalize(normal),normalize(vViewPosition)));float a=mix(.64,.96,pow(r,1.4));a*=mix(.22,1.,smoothstep(.0,.62,vTall+n3(vW*6.+gTime*.2)*.18-.09));
a*=.955+.045*sin(vTall*420.+gTime*5.);a*=uLine*smoothstep(0.,.5,uFade);outgoingLight+=vec3(.017,.021,.023)*(.6+1.9*r)*uLine;float lum=dot(outgoingLight,vec3(.3,.6,.1));outgoingLight=mix(outgoingLight,vec3(lum)*vec3(.92,1.,1.04),.45+.3*uTear);diffuseColor.a=a;}
#include <opaque_fragment>`);
  }
  put(x, y, z, yaw) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.u.uBase.value = y; this.cloth.reset(); }
  show(seconds = .6) { this.want = 1; this.rate = 1 / seconds; this.root.visible = true; }
  hide(seconds = .3) { this.want = 0; this.rate = 1 / seconds; }
  get gone() { return !this.root.visible; }
  /** unrest 0..1: how close he is to disappearing; the more, the worse the picture */
  update(dt, { target = null, camera = null } = {}) {
    dt = Math.min(dt, .05); this.time += dt; if (!this.root.visible) return; const t = this.time + this.seed, u = this.u; if (camera) this.detail(camera, 9);
    this.fade += clamp(this.want - this.fade, -this.rate * dt, this.rate * dt); if (this.want === 0 && this.fade <= 0) { this.root.visible = false; return; }
    // light that is about to fail: short gaps come more often as he loses his hold
    this.drop -= dt; const n = this.unrest; if (this.drop < -rnd(.5, 1.4) / (1 + n * 3)) this.drop = rnd(.03, .07 + n * .08); const out = this.drop > 0; const wob = .86 + .11 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + .07 * Math.sin(t * 23);
    u.uLine.value = (out ? .10 + .12 * Math.random() : wob); u.uFade.value = this.fade; const edge = this.want ? smooth(1, .5, this.fade) : 1 - this.fade; u.uTear.value = clamp((out ? .5 : 0) * n + (Math.sin(t * 1.7) > .97 ? .5 : 0) + edge * .8, 0, 1); u.gTime.value = t % 100;
    this.tick(dt); this.look(dt, target, { yaw: 24, pitch: 12, speed: .9, weight: this.name === 'laugh' ? 0 : /peek/.test(this.name) ? .3 : .6 }); this.cloth.tight += ((this.name === 'laugh' ? 2.4 : 1) - this.cloth.tight) * damp(3, dt); this.cloth.update(dt, t);
  }
  dispose() { for (const m of this.meshes) m.userData.veil?.material.dispose(); super.dispose(); }
}

/**
 * Where and when he stands. He never walks: he is there, he is looked at, he is gone, and then he is somewhere else:
 * to the left, to the right or behind, mostly half hidden by a corner, so that a shoulder and the cloth stick out.
 * mock: chance from 0 to 1 that, stared at in full view, he throws his arms up and laughs before he goes.
 * blocked(a, b): is there a wall between two points; free(x, z, y): can a body stand there; floor(x, z, y): height of the floor or null.
 */
export class Haunt {
  constructor(THREE, ghost, { blocked, free = () => true, floor = () => 0, spots = [], near = 2.4, far = 9, calm = [2.5, 7], hold = [1.5, 3.8], lost = [7, 13], mock = 0, on = {} } = {}) { Object.assign(this, { T: THREE, g: ghost, blocked, free, floor, spots, near, far, calm, hold, lost, mock, on }); this.state = 'gone'; this.wait = 1.2; this.last = ''; this.side = ''; this.active = true; this.v = Array.from({ length: 6 }, () => new THREE.Vector3()); this.best = null; this.tries = 0; }
  /** which parts of him can be seen from the eye: his left side, the middle, his right side */
  seen(eye, x, y, z) {
    const f = Math.atan2(eye.x - x, eye.z - z), rx = Math.cos(f), rz = -Math.sin(f), a = this.v[0], r = { l: 0, m: 0, r: 0 }; for (const [k, o, hs] of [['l', .27, [1.42, 1.0, .5]], ['m', 0, [1.62, 1.1, .5]], ['r', -.27, [1.42, 1.0, .5]]]) for (const h of hs) { a.set(x + rx * o, y + h, z + rz * o); if (!this.blocked(eye, a)) r[k]++; } r.all = r.l + r.m + r.r; return r;
  }
  inView(cam, x, y, z, edge = 1) { const p = this.v[1].set(x, y + 1.2, z).project(cam); return p.z < 1 && Math.abs(p.x) < edge && Math.abs(p.y) < 1.15; }
  /** a few guesses every frame, so that the search never costs a visible pause */
  search(cam, n = 10) {
    const eye = cam.getWorldPosition(this.v[2]), d = cam.getWorldDirection(this.v[3]), yaw = Math.atan2(d.x, d.z), fy = eye.y - 1.6;
    for (let i = 0; i < n; i++) {
      this.tries++; const side = this.aim ??= this.pick(); let x, z, y, dist, given = null; const s = this.spots.length && Math.random() < .5 ? this.spots[Math.random() * this.spots.length | 0] : null; const A = { left: [40, 105], right: [-105, -40], behind: [135, 225], ahead: [-28, 28] }[side];
      if (s) { [x, y, z] = [s.x, s.y ?? 0, s.z]; given = s; dist = Math.hypot(x - eye.x, z - eye.z); let a = (Math.atan2(x - eye.x, z - eye.z) - yaw) / D2R; a = ((a - A[0]) % 360 + 360) % 360 + A[0]; if (a > A[1]) continue; } else { const a = yaw + rnd(...A) * D2R; dist = rnd(side === 'ahead' ? 5 : this.near, this.far); x = eye.x + Math.sin(a) * dist; z = eye.z + Math.cos(a) * dist; y = this.floor(x, z, fy); if (y == null || Math.abs(y - fy) > 1.2) continue; }
      if (dist < this.near || dist > this.far * 1.6 || !this.free(x, z, y)) continue; const v = this.seen(eye, x, y, z); if (!v.all) continue; const half = v.all < 9 && (v.l === 0) !== (v.r === 0); if (v.all < 9 && !half) continue;
      let q = half ? 3 + (v.m > 0 && v.m < 3 ? .3 : 0) + (v.m ? .6 : 0) + (9 - v.all) * .16 : .4; q -= Math.abs(dist - 4.5) * .10; q += Math.random() * .4; if (!this.best || q > this.best.q) this.best = { x, y, z, q, half, lean: half ? (v.l ? 'l' : 'r') : '', side, dist, given };
    }
    if (this.tries < 90 && !(this.best?.half && this.tries > 30)) return null; const b = this.best; this.best = null; this.tries = 0; this.aim = null; return b;
  }
  pick() { const o = ['left', 'right', 'behind', 'left', 'right', 'behind', 'ahead'].filter(s => s !== this.last); return this.last = o[Math.random() * o.length | 0]; }
  update(dt, cam) {
    const g = this.g, eye = cam.getWorldPosition(this.v[4]), P = g.root.position; g.update(dt, { target: eye, camera: cam }); if (!this.active) { if (!g.gone && g.want) g.hide(.3); this.state = 'gone'; this.wait = 1; return; }
    if (this.state === 'gone') { this.wait -= dt; if (this.wait > 0 || !g.gone) return; const s = this.search(cam); if (!s || !this.seen(eye, s.x, s.y, s.z).all) return; // he may have walked on while the place was being chosen
      const lag = Math.random() * .12 - .06; g.put(s.x, s.y, s.z, Math.atan2(eye.x - s.x, eye.z - s.z) + lag); g.play(s.half ? `peek_${s.lean}` : 'stand', { fade: 0, from: Math.random() * 3 }); g.unrest = 0; g.show(this.inView(cam, s.x, s.y, s.z) ? 1.1 : .35); this.spot = s; this.side = s.side; this.state = 'there'; this.t = 0; this.eyed = 0; this.asked = false; this.limit = rnd(...this.hold); this.patience = rnd(...this.lost); this.on.appear?.(s); return; }
    this.t += dt; const vis = this.inView(cam, P.x, P.y, P.z, .92) && this.seen(eye, P.x, P.y, P.z).all > 0, d = Math.hypot(eye.x - P.x, eye.z - P.z); if (vis && !this.was) this.on.seen?.(this.spot); this.was = vis; if (vis) this.eyed += dt; g.unrest = clamp(this.eyed / this.limit, 0, 1);
    if (vis && !this.asked && this.eyed > this.limit) { this.asked = true; if (!this.spot.half && d > this.near + .6 && Math.random() < this.mock) { g.play('laugh', { once: true, fade: .3 }); this.limit += 4.6; this.patience += 6; this.on.laugh?.(this.spot); } }
    if (this.eyed > this.limit || d < this.near * .8 || this.t > this.patience || (!vis && this.eyed > .5)) { g.hide(vis ? .28 : .05); this.state = 'gone'; this.was = false; this.wait = rnd(...this.calm); this.on.vanish?.(this.spot, this.eyed); }
  }
}

/** A body that walks but does not pass through walls: Rapier character controller for the monster. */
export class Mover {
  constructor(RAPIER, world, { radius = .3, half = .62, groups = 0x0002fffd } = {}) { this.w = world; this.off = half + radius; this.b = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.c = world.createCollider(RAPIER.ColliderDesc.capsule(half, radius).setCollisionGroups(groups), this.b); this.k = world.createCharacterController(.02); this.k.enableAutostep(.32, .15, false); this.k.enableSnapToGround(.35); this.k.setApplyImpulsesToDynamicBodies(true); this.g = groups; this.vy = 0; this.real = 0; }
  place(p) { this.b.setTranslation({ x: p.x, y: p.y + this.off, z: p.z }, true); }
  /** v is the wanted speed; pos is moved by what the walls allow */
  step(pos, vx, vz, dt) { this.vy = Math.max(-9, this.vy - 9.81 * dt); this.place(pos); this.k.computeColliderMovement(this.c, { x: vx * dt, y: this.vy * dt, z: vz * dt }, undefined, this.g); const m = this.k.computedMovement(); if (this.k.computedGrounded()) this.vy = -.5; pos.x += m.x; pos.y += m.y; pos.z += m.z; this.real = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4); this.b.setNextKinematicTranslation({ x: pos.x, y: pos.y + this.off, z: pos.z }); return this.real; }
}
