// Event-specific set dressing, kept as named builders so the game and the asset catalog share
// one definition. Geometry builders return a vertex-coloured BufferGeometry (origin on the track
// centre line at rail-base height, +z = direction of travel); the rest return Breakables/Groups.
import * as THREE from 'three';
import { C, MAT, box, cyl, cone, sph, blob, merge } from './kit.js';
import { Breakable } from './vfx.js';

const PI = Math.PI;
const R = (a, b) => a + Math.random() * (b - a);

export function railStubsLip() {
  return merge([box(0.22, 0.27, 5, C.steel).rotateX(-0.35).translate(-0.95, 1, 2.2), box(0.22, 0.27, 4, C.steel).rotateX(-0.2).rotateY(0.15).translate(0.95, 0.6, 1.8), blob(1.5, C.rock, 0.3, 2).translate(-9.5, -0.6, 2), blob(1.3, C.rockD, 0.3, 4).translate(9, -0.5, 2)]);
}

export function railStubsLanding() {
  return merge([box(0.22, 0.27, 4, C.steel).rotateX(0.25).translate(-0.95, 0.6, -1.6), box(0.22, 0.27, 5, C.steel).rotateX(0.35).translate(0.95, 0.9, -2)]);
}

export function stationPlatform() {
  return merge([box(5.4, 1.1, 12.05, C.concrete).translate(0, 0.55, 0), box(0.5, 0.06, 12.05, C.yellow).translate(-2.2, 1.12, 0), box(0.5, 0.06, 12.05, C.yellow).translate(2.2, 1.12, 0)]);
}

export function stationCanopy() {
  return merge([box(6.4, 0.3, 12.05, C.white, 0.1).translate(0, 5.6, 0), box(6.5, 0.34, 12.07, C.teal).translate(0, 5.3, 0)]);
}

export function stationPost() {
  return merge([cyl(0.18, 0.18, 4.2, C.steel, 8).translate(0, 3.2, 0), box(1.8, 0.7, 0.14, C.navy, 0.1).translate(0, 4.4, 0)]);
}

export function stationBench() {
  return merge([box(2.6, 0.16, 0.7, C.wood).translate(0, 1.6, 0), box(2.6, 0.7, 0.12, C.wood).translate(0, 2, -0.3)]);
}

export function crossingRoad() {
  return merge([box(300, 0.16, 13, C.asphalt).translate(0, 0.14, 0), ...Array.from({ length: 24 }, (_, i) => box(4, 0.04, 0.3, C.white).translate(-144 + i * 12.5 + (Math.abs(-144 + i * 12.5) < 8 ? 500 : 0), 0.24, 0)),
        box(300, 0.05, 0.3, C.yellow).translate(0, 0.24, 6), box(300, 0.05, 0.3, C.yellow).translate(0, 0.24, -6), box(8, 0.1, 13, C.concreteD).translate(0, 0.3, 0)]);
}

export function bufferStop() {
  return merge([box(6, 3.4, 2, C.concreteD, 0.3).translate(0, 1.7, 0), box(6.1, 0.6, 2.1, C.yellow).translate(0, 2.4, 0)]);
}

export function switchStand() {
  return merge([box(0.8, 1.2, 0.8, C.yellow, 0.1).translate(0, 0.6, 0), cyl(0.07, 0.07, 1.6, C.steel, 5).translate(0, 1.6, 0)]);
}

export function brokenBridgeEnd(d) {
  return merge([box(6.6, 0.8, 7, C.concrete).rotateX(d * 0.5).translate(0, -2, 0), box(0.24, 0.27, 9, C.steel).rotateX(d * 0.7).translate(-0.95, -2.4, d * 1), box(0.24, 0.27, 7, C.steel).rotateX(d * 0.4).translate(0.95, -1.2, d * 0.5), box(0.5, 0.5, 7, C.red).rotateX(d * 0.9).translate(3.6, 3, d * 2)]);
}

export function overpass() {
  return merge([box(150, 1.4, 12, C.concrete).translate(0, 11.4, 0), box(150, 1, 0.5, C.concreteD).translate(0, 12.6, 6), box(150, 1, 0.5, C.concreteD).translate(0, 12.6, -6), ...[-52, -31, -9.5, 9.5, 31, 52].map((x) => box(2.4, 10.8, 5, C.concreteD, 0.4).translate(x, 5.4, 0)),
        box(60, 0.4, 10, C.asphalt).translate(-100, 5.9, 0).rotateZ(0), box(150, 0.12, 0.3, C.yellow).translate(0, 12.16, 0)]);
}

export function stuntRamps() {
  const ramp = (s) => merge([box(26, 0.5, 9, C.wood).rotateZ(s * 0.3).translate(s * 26.5, 3.4, 0), box(1, 7.4, 8.6, C.steelD).translate(s * 14.8, 3.6, 0), box(1, 3.6, 8.6, C.steelD).translate(s * 26, 1.8, 0),
        box(26.4, 0.5, 0.4, C.yellow).rotateZ(s * 0.3).translate(s * 26.5, 3.9, 4.5), box(26.4, 0.5, 0.4, C.yellow).rotateZ(s * 0.3).translate(s * 26.5, 3.9, -4.5)]);
  return merge([ramp(1), ramp(-1), box(110, 0.16, 9, C.asphalt).translate(94, 0.12, 0), box(110, 0.16, 9, C.asphalt).translate(-94, 0.12, 0)]);
}

// messy nailed-on planks over the intro tunnel mouth (breakable)
export function boardedUp() {
  const b = new Breakable();
  const tones = [C.wood, C.woodD, 0xa87848, 0xd29b66];
  for (let i = 0; i < 13; i++) { const y = 0.9 + i * 0.62 + R(-0.12, 0.12); b.add(box(R(12, 15), R(0.42, 0.6), 0.22, tones[i % 4], 0.05), R(-0.8, 0.8), y, R(-0.15, 0.15), MAT.solid, { rz: R(-0.13, 0.13) }); }
  for (let i = 0; i < 5; i++) b.add(box(0.6, R(8, 10), 0.24, tones[(i + 1) % 4], 0.05), -5.2 + i * 2.6 + R(-0.5, 0.5), 4.4, 0.3, MAT.solid, { rz: R(-0.35, 0.35) });
  b.add(merge([box(5, 2.2, 0.2, C.yellow, 0.2), box(4.2, 0.5, 0.24, C.ink).translate(0, 0.35, 0), box(3, 0.4, 0.24, C.ink).translate(0, -0.45, 0)]), 0.4, 4.3, 0.55, MAT.solid, { rz: -0.1 });
  return { b, tones };
}

// the delivery truck stuck on the level crossing (breakable)
export function crossingTruck() {
  const tb = new Breakable();
  tb.add(merge([box(2.6, 2.5, 2.8, C.blue, 0.4).translate(0, 2.1, 0), box(2.64, 0.9, 1.3, C.ink, 0.15).translate(0, 2.6, 0.8)]), 0, 0, 6, MAT.gloss, { heavy: true, r: 1.2 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) tb.add(box(2.5, 1.5, 2, (i + j) % 2 ? C.white : C.yellow, 0.15), 0, 1.9 + j * 1.5, 3.4 - i * 2.05, MAT.solid);
  tb.add(box(2.4, 0.5, 11.4, C.steelD), 0, 0.9, 1, MAT.solid, { heavy: true });
  return tb;
}

export function rainbow() {
  const rb = new THREE.Group();
  [0xff5a5a, 0xffb347, 0xfff36b, 0x6fe28a, 0x58b8ff, 0x9a7bff].forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(22 - i * 0.7, 0.36, 6, 40, PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.userData.own = true; rb.add(m); });
  return rb;
}
