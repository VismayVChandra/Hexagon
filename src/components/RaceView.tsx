import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Car } from '../data/cars';
import { CAR_MODELS } from '../data/carModels';
import { createRace, TRACK_WIDTH, trackAt, trackPoints, TRACK_LEN } from '../lib/race';
import { makeRaceCar, type RaceCarModel } from '../lib/raceCar';

/**
 * The race track in 3D: two cars from the garage lap a looping circuit with kerbs, a start gantry and trees, filmed like a broadcast
 * (chase car, trackside, helicopter, overview). The cars' positions come from the pure race maths in lib/race.ts, driven by a clock
 * the parent supplies (the session timer, or a plain clock on the Race page), so the picture is always exactly where the race is.
 */

export interface RaceViewProps {
  carA: Car;
  carB: Car;
  seed: string;
  /** Race clock in ms. */
  tMs: number;
  /** Whether the clock is running (the view keeps it moving smoothly between updates). */
  running: boolean;
  /** How many race milliseconds pass per real millisecond (1 unless the race is sped up). */
  speed?: number;
  label?: string;
}

const CAR_SCALE = 1.55;
const LANES = [-2.3, 2.3];
const CAMS = ['chase', 'side', 'heli', 'chase', 'overview'] as const;
type Cam = (typeof CAMS)[number];
const CAM_SECONDS: Record<Cam, number> = { chase: 8, side: 7, heli: 8, overview: 6 };

/** Build a flat ribbon along the track between two offsets from the centre line, with a colour per segment. */
function ribbon(pts: ReturnType<typeof trackPoints>, off0: number, off1: number, y: number, color: (i: number) => THREE.Color): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const c = color(i);
    const p = (q: typeof a, o: number) => [q.x - q.dz * o, y, q.z + q.dx * o];
    const [a0, a1, b0, b1] = [p(a, off0), p(a, off1), p(b, off0), p(b, off1)];
    pos.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
}

export default function RaceView({ carA, carB, seed, tMs, running, speed = 1, label }: RaceViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const live = useRef({ tMs, running, speed, anchor: performance.now() });
  // keep the clock smooth: when the parent reports a new time, the view continues from it
  const prev = useRef({ tMs, running });
  if (prev.current.tMs !== tMs || prev.current.running !== running) {
    live.current.anchor = performance.now();
    prev.current = { tMs, running };
  }
  live.current.tMs = tMs;
  live.current.running = running;
  live.current.speed = speed;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cars = [carA, carB];
    const race = createRace(seed, carA, carB);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const canvas = renderer.domElement;
    canvas.style.touchAction = 'pan-y';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    const SKY = new THREE.Color(0xa9d3e0);
    const scene = new THREE.Scene();
    scene.background = SKY;
    scene.fog = new THREE.Fog(SKY, 90, 260);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;
    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5f7a4a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
    sun.position.set(60, 90, 40);
    scene.add(sun);

    const disposables: { dispose(): void }[] = [];
    const keep = <T extends { dispose(): void }>(x: T): T => {
      disposables.push(x);
      return x;
    };

    // ----- ground and road
    const grass = new THREE.Mesh(keep(new THREE.CircleGeometry(420, 48)), keep(new THREE.MeshStandardMaterial({ color: 0x5f9a58, roughness: 1 })));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.02;
    scene.add(grass);
    const pts = trackPoints(260);
    const half = TRACK_WIDTH / 2;
    const asphalt = new THREE.Color(0x2c3036);
    const asphalt2 = new THREE.Color(0x30343b);
    const road = ribbon(pts, -half, half, 0.0, (i) => (i % 2 ? asphalt : asphalt2));
    scene.add(road);
    const red = new THREE.Color(0xd9433b);
    const white = new THREE.Color(0xf4f1ea);
    const kerbIn = ribbon(pts, -half - 0.9, -half, 0.01, (i) => (Math.floor(i / 2) % 2 ? red : white));
    const kerbOut = ribbon(pts, half, half + 0.9, 0.01, (i) => (Math.floor(i / 2) % 2 ? red : white));
    scene.add(kerbIn, kerbOut);
    const dash = ribbon(pts, -0.12, 0.12, 0.012, (i) => (Math.floor(i / 2) % 2 ? new THREE.Color(0xf2c14e) : new THREE.Color(0x2c3036)));
    scene.add(dash);
    for (const m of [road, kerbIn, kerbOut, dash]) {
      keep(m.geometry);
      keep(m.material as THREE.Material);
    }

    // start / finish: a chequered strip and a gantry in honey colours
    const start = trackAt(0);
    const startRoot = new THREE.Group();
    startRoot.position.set(start.x, 0, start.z);
    startRoot.rotation.y = Math.atan2(-start.dz, start.dx);
    const chk = document.createElement('canvas');
    chk.width = 64;
    chk.height = 16;
    const cg = chk.getContext('2d');
    if (cg) {
      for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
        cg.fillStyle = (x + y) % 2 ? '#111' : '#f4f1ea';
        cg.fillRect(x * 8, y * 8, 8, 8);
      }
    }
    const chkTex = keep(new THREE.CanvasTexture(chk));
    chkTex.magFilter = THREE.NearestFilter;
    const strip = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.4, TRACK_WIDTH)), keep(new THREE.MeshBasicMaterial({ map: chkTex })));
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.02;
    startRoot.add(strip);
    const postMat = keep(new THREE.MeshStandardMaterial({ color: 0xe9b44c, metalness: 0.3, roughness: 0.4 }));
    const postGeo = keep(new THREE.CylinderGeometry(0.4, 0.4, 9, 6));
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(0, 4.5, s * (half + 1.6));
      startRoot.add(post);
    }
    const bar = new THREE.Mesh(keep(new THREE.BoxGeometry(1.4, 1.8, TRACK_WIDTH + 4.4)), postMat);
    bar.position.set(0, 9, 0);
    startRoot.add(bar);
    scene.add(startRoot);

    // trees and honey-hex markers around the circuit
    const treeGeo = keep(new THREE.ConeGeometry(2.4, 7, 7));
    const trunkGeo = keep(new THREE.CylinderGeometry(0.4, 0.5, 2, 6));
    const treeMat = keep(new THREE.MeshStandardMaterial({ color: 0x3e7a47, roughness: 0.9 }));
    const treeMat2 = keep(new THREE.MeshStandardMaterial({ color: 0x4f8f4f, roughness: 0.9 }));
    const trunkMat = keep(new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 }));
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, 90);
    const trees2 = new THREE.InstancedMesh(treeGeo, treeMat2, 40);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 130);
    const dummy = new THREE.Object3D();
    let ti = 0;
    let ti2 = 0;
    for (let i = 0; i < 130; i++) {
      const p = trackAt(i / 130 + (((i * 7919) % 100) / 100) * 0.006);
      // trees only on the outer side of the circuit, well back from the kerb, so the cameras keep a clear view
      const probe = Math.hypot(p.x - p.dz * 10, p.z + p.dx * 10) > Math.hypot(p.x, p.z) ? 1 : -1;
      const out = half + 13 + ((i * 131) % 17) * 1.7;
      const x = p.x - p.dz * out * probe;
      const z = p.z + p.dx * out * probe;
      const sc = 0.55 + (((i * 53) % 10) / 10) * 0.7;
      dummy.position.set(x, 1 + 3.5 * sc, z);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      if (i % 3 === 0 && ti2 < 40) trees2.setMatrixAt(ti2++, dummy.matrix);
      else if (ti < 90) trees.setMatrixAt(ti++, dummy.matrix);
      dummy.position.set(x, 1 * sc, z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
    }
    trees.count = ti;
    trees2.count = ti2;
    scene.add(trees, trees2, trunks);
    const hexGeo = keep(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 6));
    const hexMat = keep(new THREE.MeshStandardMaterial({ color: 0xe9b44c, roughness: 0.5, metalness: 0.2 }));
    const hexes = new THREE.InstancedMesh(hexGeo, hexMat, 24);
    for (let i = 0; i < 24; i++) {
      const p = trackAt(i / 24 + 0.02);
      const out = half + 2.6;
      dummy.position.set(p.x + p.dz * out, 1.1, p.z - p.dx * out);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      hexes.setMatrixAt(i, dummy.matrix);
    }
    scene.add(hexes);

    // ----- the cars
    const models: RaceCarModel[] = cars.map((c) => makeRaceCar(c));
    const shadowTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      if (g) {
        const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
        gr.addColorStop(0, 'rgba(0,0,0,0.8)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      }
      return keep(new THREE.CanvasTexture(c));
    })();
    const roots = models.map((m, i) => {
      const root = new THREE.Group();
      m.group.scale.setScalar(CAR_SCALE);
      root.add(m.group);
      const sh = new THREE.Mesh(keep(new THREE.PlaneGeometry(8.5, 4.4)), keep(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })));
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.03;
      root.add(sh);
      // a coloured marker above each car so you can tell them apart from far away
      const tag = new THREE.Mesh(keep(new THREE.ConeGeometry(0.7, 1.4, 4)), keep(new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffd34d : 0x58c4aa })));
      tag.rotation.x = Math.PI;
      tag.position.y = 5.2;
      root.add(tag);
      scene.add(root);
      return { root, tag };
    });

    // real models replace the painted ones when they have loaded (only for cars that have one)
    let disposed = false;
    cars.forEach((c, i) => {
      const info = CAR_MODELS[c.id];
      if (!info) return;
      void (async () => {
        try {
          const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
          const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}models/${c.id}.glb`);
          if (disposed) return;
          const holder = new THREE.Group();
          holder.add(gltf.scene);
          if (info.flip) holder.rotation.y = Math.PI;
          models[i].group.add(holder);
          models[i].built.visible = false;
          models[i].wheels.length = 0;
        } catch {
          /* the painted car stays */
        }
      })();
    });

    // confetti at the line when a Grand Prix is won
    const CONF = 90;
    const cPos = new Float32Array(CONF * 3).fill(-500);
    const cVel = new Float32Array(CONF * 3);
    const cLife = new Float32Array(CONF);
    const cCol = new Float32Array(CONF * 3);
    const cGeo = keep(new THREE.BufferGeometry());
    cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    cGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
    const confetti = new THREE.Points(cGeo, keep(new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false })));
    confetti.frustumCulled = false;
    scene.add(confetti);
    const palette = [0xffd34d, 0x58c4aa, 0xd9433b, 0xffffff, 0x4a6fa5].map((h) => new THREE.Color(h));
    const burst = (at: THREE.Vector3) => {
      for (let i = 0; i < CONF; i++) {
        cPos.set([at.x, at.y + 2, at.z], i * 3);
        const a = Math.random() * Math.PI * 2;
        const s = 4 + Math.random() * 9;
        cVel.set([Math.cos(a) * s, 9 + Math.random() * 10, Math.sin(a) * s], i * 3);
        cLife[i] = 1.6 + Math.random();
        const c = palette[i % palette.length];
        cCol.set([c.r, c.g, c.b], i * 3);
      }
      (cGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    };

    // ----- camera
    const camera = new THREE.PerspectiveCamera(52, 1.1, 0.5, 700);
    const camPos = new THREE.Vector3(0, 60, 90);
    const camLook = new THREE.Vector3();
    let camInit = false;
    let camIdx = 0;
    let camClock = 0;
    let manualUntil = 0;
    const fit = () => {
      const w = host.clientWidth || 320;
      const h = host.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 62 : 50;
      camera.updateProjectionMatrix();
    };
    const onTap = () => {
      camIdx = (camIdx + 1) % CAMS.length;
      camClock = 0;
      manualUntil = performance.now() + 15_000;
    };
    canvas.addEventListener('pointerup', onTap);

    const carPos = [new THREE.Vector3(), new THREE.Vector3()];
    const carDir = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 0)];
    const headings = [0, 0];
    const rolls = [0, 0];
    const lastGp = { n: 0, winner: -1 };
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    let visible = true;
    let lost = false;

    const place = (i: 0 | 1, dist: number, dt: number) => {
      const p = trackAt(dist);
      const q = trackAt(dist + 0.004);
      const off = LANES[i] + 0.55 * Math.sin(dist * Math.PI * 4 + i * 2.1);
      const x = p.x - p.dz * off;
      const z = p.z + p.dx * off;
      carPos[i].set(x, 0, z);
      let h = Math.atan2(-(q.z - p.z), q.x - p.x);
      const hPrev = headings[i];
      // shortest turn, to avoid spinning the long way round at the wrap
      let dh = h - hPrev;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      h = hPrev + dh;
      headings[i] = h;
      carDir[i].set(p.dx, 0, p.dz);
      const turnRate = dt > 0 ? dh / dt : 0;
      rolls[i] += (Math.max(-0.1, Math.min(0.1, turnRate * 0.07)) - rolls[i]) * Math.min(1, dt * 6);
      const r = roots[i].root;
      r.position.copy(carPos[i]);
      r.rotation.y = h;
      models[i].group.rotation.x = rolls[i];
      const wheelAng = -(dist * TRACK_LEN) / (models[i].wheelRadius * CAR_SCALE);
      for (const w of models[i].wheels) w.rotation.z = wheelAng;
    };

    const tick = (now: number) => {
      raf = 0;
      if (lost) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      const L = live.current;
      const t = L.running && !reduce ? L.tMs + (now - L.anchor) * L.speed : L.tMs;
      const s = race.at(t);
      place(0, s.cars[0].dist, dt);
      place(1, s.cars[1].dist, dt);
      roots[0].tag.position.y = 5.2 + Math.sin(clock * 4) * 0.25;
      roots[1].tag.position.y = 5.2 + Math.sin(clock * 4 + 1.5) * 0.25;
      roots[0].tag.rotation.y = clock * 2;
      roots[1].tag.rotation.y = clock * 2;

      // a new winner this frame: confetti at the line
      if (s.justWon != null && (lastGp.n !== s.gp || lastGp.winner !== s.justWon)) {
        lastGp.n = s.gp;
        lastGp.winner = s.justWon;
        burst(new THREE.Vector3(start.x, 0, start.z));
      }
      for (let i = 0; i < CONF; i++) {
        if (cLife[i] <= 0) {
          cPos[i * 3 + 1] = -500;
          continue;
        }
        cLife[i] -= dt;
        cVel[i * 3 + 1] -= 18 * dt;
        cPos[i * 3] += cVel[i * 3] * dt;
        cPos[i * 3 + 1] += cVel[i * 3 + 1] * dt;
        cPos[i * 3 + 2] += cVel[i * 3 + 2] * dt;
      }
      cGeo.attributes.position.needsUpdate = true;

      // director: cut between cameras every few seconds (a tap takes over for a while)
      camClock += dt;
      if (now > manualUntil && camClock > CAM_SECONDS[CAMS[camIdx]]) {
        camIdx = (camIdx + 1) % CAMS.length;
        camClock = 0;
      }
      const cam: Cam = s.celebrating ? 'chase' : CAMS[camIdx];
      const lead = s.celebrating && s.justWon != null ? s.justWon : s.leader;
      const lp = carPos[lead];
      const ld = carDir[lead];
      const tp = new THREE.Vector3();
      const tl = new THREE.Vector3();
      if (cam === 'chase') {
        tp.set(lp.x - ld.x * 15, 6.2, lp.z - ld.z * 15);
        tl.set(lp.x + ld.x * 9, 1.4, lp.z + ld.z * 9);
      } else if (cam === 'side') {
        const ahead = trackAt(s.cars[lead].dist + 0.045);
        tp.set(ahead.x + ahead.dz * (half + 14), 4.2, ahead.z - ahead.dx * (half + 14));
        tl.copy(lp).setY(1.2);
      } else if (cam === 'heli') {
        tp.set(lp.x - ld.x * 18 + ld.z * 8, 30, lp.z - ld.z * 18 - ld.x * 8);
        tl.set(lp.x + ld.x * 8, 0, lp.z + ld.z * 8);
      } else {
        tp.set(0, 84, 98);
        tl.set(0, 0, 4);
      }
      if (!camInit) {
        camPos.copy(tp);
        camLook.copy(tl);
        camInit = true;
      }
      const k = reduce ? 1 : 1 - Math.exp(-dt * (cam === 'side' ? 5 : 3.2));
      camPos.lerp(tp, k);
      camLook.lerp(tl, k);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      renderer.render(scene, camera);
      if (visible) raf = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (!raf && !lost && visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };
    const onRestored = () => {
      lost = false;
      startLoop();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    const ro = new ResizeObserver(() => {
      fit();
      if (!raf) renderer.render(scene, camera);
    });
    ro.observe(host);
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting !== false && document.visibilityState === 'visible';
      if (visible) startLoop();
    });
    io.observe(host);
    const onVis = () => {
      visible = document.visibilityState === 'visible';
      if (visible) startLoop();
    };
    document.addEventListener('visibilitychange', onVis);
    fit();
    startLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      lost = true;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('pointerup', onTap);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      models.forEach((m) => m.dispose());
      disposables.forEach((d) => d.dispose());
      trees.dispose();
      trees2.dispose();
      trunks.dispose();
      hexes.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [carA, carB, seed]);

  return <div ref={hostRef} className="race-3d" role="img" aria-label={label ?? `${carA.name} racing ${carB.name}`} />;
}
