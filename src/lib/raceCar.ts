import * as THREE from 'three';
import type { Car } from '../data/cars';
import { SPECS, buildShape } from './carShape';

/** A light version of the 3D car, for racing: painted body, glass, lights and four spinning wheels (no workshop parts). Nose points along +x. */
export interface RaceCarModel {
  group: THREE.Group;
  /** The painted car and wheels, hidden when a real model takes over. */
  built: THREE.Group;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  dispose(): void;
}

export function makeRaceCar(car: Car): RaceCarModel {
  const spec = SPECS[car.style];
  const shape = buildShape(spec);
  const { L, W, R } = spec;
  const group = new THREE.Group();
  const built = new THREE.Group();
  group.add(built);

  const paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(car.color), metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.9 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.3, roughness: 0.5 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xfff2c0, emissiveIntensity: 1.6 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x5a0d0d, emissive: 0xff2a1e, emissiveIntensity: 1.2 });
  const accent = new THREE.MeshStandardMaterial({ color: new THREE.Color(car.accent ?? car.shade), metalness: 0.3, roughness: 0.4 });

  built.add(new THREE.Mesh(shape.paint, paint));
  built.add(new THREE.Mesh(shape.glass, glass));

  const noseT = 0.965;
  const noseY = (shape.topAt(noseT) + shape.botAt(noseT)) / 2;
  const tailY = (shape.topAt(0.03) + shape.botAt(0.03)) / 2 + 0.03;
  const trimGeos: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    trimGeos.push(g);
    return g;
  };
  const ball = new THREE.SphereGeometry(0.1, 14, 10);
  trimGeos.push(ball);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(ball, lamp);
    hl.scale.set(1.5, 0.55, 1.9);
    hl.position.set(shape.xAt(0.945), noseY + 0.07, s * W * 0.34);
    built.add(hl);
    const tl = new THREE.Mesh(box(0.05, 0.1, 0.3), tail);
    tl.position.set(shape.xAt(0.022), tailY, s * W * 0.34);
    built.add(tl);
  }
  const grille = new THREE.Mesh(box(0.06, 0.16, W * 0.34), dark);
  grille.position.set(shape.xAt(0.975), noseY - 0.02, 0);
  built.add(grille);
  if (car.style === 'supercar') {
    const wing = new THREE.Mesh(box(0.34, 0.035, W * 0.92), dark);
    wing.position.set(shape.xAt(0.035), shape.topAt(0.08) + 0.22, 0);
    built.add(wing);
  }
  if (car.accent && (car.style === 'coupe' || car.style === 'supercar')) {
    const stripe = new THREE.Mesh(box(L * 0.8, 0.012, 0.2), accent);
    stripe.position.set(0, shape.topAt(0.5) + 0.008, 0);
    built.add(stripe);
  }

  // wheels: tyre, rim and spokes, spinning around the axle (z)
  const wheels: THREE.Object3D[] = [];
  const tireW = Math.min(0.26, W * 0.13);
  const tireGeo = new THREE.CylinderGeometry(R, R, tireW, 28);
  const rimGeo = new THREE.CylinderGeometry(R * 0.62, R * 0.62, tireW * 1.02, 24);
  const spokeGeo = new THREE.BoxGeometry(R * 1.1, 0.045, tireW * 1.06);
  trimGeos.push(tireGeo, rimGeo, spokeGeo);
  for (const wx of [spec.wb / 2, -spec.wb / 2]) {
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, rubber);
      tire.rotation.x = Math.PI / 2;
      w.add(tire);
      const rm = new THREE.Mesh(rimGeo, rim);
      rm.rotation.x = Math.PI / 2;
      w.add(rm);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(spokeGeo, dark);
        sp.rotation.z = (i / 3) * Math.PI;
        w.add(sp);
      }
      w.position.set(wx, R, s * (W / 2 - tireW / 2 - 0.07));
      built.add(w);
      wheels.push(w);
    }
  }

  return {
    group,
    built,
    wheels,
    wheelRadius: R,
    dispose() {
      shape.paint.dispose();
      shape.glass.dispose();
      trimGeos.forEach((g) => g.dispose());
      [paint, glass, rubber, rim, dark, lamp, tail, accent].forEach((m) => m.dispose());
    },
  };
}
