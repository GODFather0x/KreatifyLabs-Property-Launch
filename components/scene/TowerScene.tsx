"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Cloud, Clouds, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { PLATE, TOWER, type Unit } from "@/lib/tower";
import { moving, scene as state, sceneVersion, subscribeScene, wake } from "@/lib/sceneStore";
import { asset } from "@/lib/site";

/* Status colours for the homes on the open floor. Everything else in the model is one pale finish. */
const C = {
  avail: "#2f9f72",
  reserved: "#d09a2e",
  sold: "#9aa29d",
  accent: "#d1a865",
} as const;

const W = PLATE.w / 100; // 6 units wide
const D = PLATE.h / 100; // 3.6 units deep
const FLOOR_H = 1;
const LIFT = 2.6;
const HOME_FLOORS = Array.from({ length: TOWER.lastHomeFloor - TOWER.firstHomeFloor + 1 }, (_, i) => TOWER.firstHomeFloor + i);
const baseY = (floor: number) => (floor - 1) * FLOOR_H;

/* ---------- Studio light: the tower is shown as a white architectural model ---------- */

function Studio({ shadows }: { shadows: boolean }) {
  return (
    <>
      <hemisphereLight args={["#d6e6f6", "#9a917f", 0.55]} />
      {/* Low morning sun from the harbour side: warm on the faces it reaches, long soft shadows. */}
      <directionalLight position={[90, 110, 70]} intensity={4.4} color="#fff0d8" castShadow={shadows} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-150, 150, 130, -90, 1, 420]} />
      </directionalLight>
      <directionalLight position={[-30, 20, -20]} intensity={0.3} color="#cfe0f2" />
    </>
  );
}

/* ---------- Tower ---------- */

const MODEL_WHITE = new THREE.MeshStandardMaterial({ color: "#f1ece2", roughness: 0.78 });
const MODEL_GLASS = new THREE.MeshStandardMaterial({ color: "#7391a8", roughness: 0.07, metalness: 0.92, envMapIntensity: 1.15 });
const MODEL_CLEAR = new THREE.MeshStandardMaterial({ color: "#e6eef2", roughness: 0.1, transparent: true, opacity: 0.32 });

const MODELS = {
  floorA: asset("/models/floor-a.glb"),
  floorB: asset("/models/floor-b.glb"),
  podium: asset("/models/podium.glb"),
  crown: asset("/models/crown.glb"),
  harbour: asset("/models/harbour-kit.glb"),
} as const;

/** Loads a Blender-built part and gives it the single pale finish of an architect's model. */
function useModel(url: string, shadows: boolean) {
  const gltf = useGLTF(url, false);
  return useMemo(() => {
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as THREE.Material).name;
      mesh.material = name === "Balustrade" ? MODEL_CLEAR : name === "CityGlass" ? MODEL_GLASS : MODEL_WHITE;
      mesh.castShadow = shadows && name !== "Balustrade";
      mesh.receiveShadow = shadows;
    });
    return gltf.scene;
  }, [gltf, shadows]);
}

const STATUS_COLOUR: Record<Unit["status"], string> = { available: C.avail, reserved: C.reserved, sold: C.sold };

function UnitBlock({ unit }: { unit: Unit }) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const hovered = useRef(false);
  const { x, y, w, h } = unit.plan;
  const cx = (x + w / 2) / 100 - W / 2;
  const cz = (y + h / 2) / 100 - D / 2;
  const colour = useMemo(() => new THREE.Color(STATUS_COLOUR[unit.status]), [unit.status]);
  const accent = useMemo(() => new THREE.Color(C.accent), []);

  useFrame((_, dt) => {
    if (!mesh.current || !material.current) return;
    const selected = state.selectedId === unit.id;
    const match = state.matching.has(unit.id);
    const open = state.mode === "picker" ? 1 : 0;
    const height = open * (selected ? 0.62 : hovered.current ? 0.44 : match ? 0.34 : 0.12);
    mesh.current.scale.y = THREE.MathUtils.damp(mesh.current.scale.y, Math.max(height, 0.001), 9, dt);
    mesh.current.position.y = mesh.current.scale.y / 2;
    material.current.color.lerp(selected ? accent : colour, 1 - Math.exp(-10 * dt));
    material.current.emissive.copy(material.current.color);
    material.current.emissiveIntensity = THREE.MathUtils.damp(material.current.emissiveIntensity, selected ? 0.4 : match ? 0.16 : 0.03, 8, dt);
    material.current.opacity = THREE.MathUtils.damp(material.current.opacity, match || selected ? 1 : 0.5, 8, dt);
  });

  const overUi = (event: ThreeEvent<PointerEvent | MouseEvent>) =>
    state.mode !== "picker" || Boolean((event.nativeEvent.target as HTMLElement | null)?.closest?.("[data-ui]"));

  return (
    <mesh
      ref={mesh}
      position={[cx, 0, cz]}
      scale={[w / 100 - 0.1, 0.001, h / 100 - 0.1]}
      castShadow
      receiveShadow
      onClick={(event) => {
        if (overUi(event)) return;
        event.stopPropagation();
        state.onPickUnit?.(unit.id);
      }}
      onPointerOver={(event) => {
        if (overUi(event)) return;
        event.stopPropagation();
        hovered.current = true;
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        hovered.current = false;
        document.body.style.cursor = "";
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial ref={material} color={colour} roughness={0.55} transparent />
    </mesh>
  );
}

function OpenFloor() {
  const group = useRef<THREE.Group>(null);
  useSyncExternalStore(subscribeScene, sceneVersion, sceneVersion);
  useFrame(() => {
    if (group.current) group.current.position.y = baseY(state.floor) + 0.14;
  });
  return (
    <group ref={group}>
      {state.units.map((unit) => (
        <UnitBlock key={unit.id} unit={unit} />
      ))}
      {state.units.length > 2 ? (
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[1.4, 0.6, 0.8]} />
          <meshStandardMaterial color="#d9d5cc" roughness={0.8} />
        </mesh>
      ) : null}
    </group>
  );
}

type FacadePart = { kind: "white" | "glass" | "clear"; geometry: THREE.BufferGeometry };

/**
 * Turns one Blender-built floor into at most three merged meshes, one per finish. Thirty floors of mullions, balconies
 * and balustrades then draw as a few instanced meshes in place of hundreds of separate ones, which is what makes
 * the fine detail affordable on integrated graphics.
 */
function useFacadeParts(model: THREE.Object3D): FacadePart[] {
  return useMemo(() => {
    const buckets: Record<FacadePart["kind"], THREE.BufferGeometry[]> = { white: [], glass: [], clear: [] };
    model.updateMatrixWorld(true);
    model.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const kind = mesh.material === MODEL_CLEAR ? "clear" : mesh.material === MODEL_GLASS ? "glass" : "white";
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      Object.keys(geometry.attributes).forEach((name) => {
        if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
      });
      if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
      geometry.applyMatrix4(mesh.matrixWorld);
      buckets[kind].push(geometry);
    });
    return (Object.keys(buckets) as FacadePart["kind"][])
      .filter((kind) => buckets[kind].length > 0)
      .map((kind) => ({ kind, geometry: mergeGeometries(buckets[kind], false) }));
  }, [model]);
}

const FACADE_MATERIAL = { white: MODEL_WHITE, glass: MODEL_GLASS, clear: MODEL_CLEAR } as const;

/** Every floor that uses one facade design, drawn as instances that ride with their floor when the tower opens. */
function FacadeInstances({
  parts,
  indices,
  floors,
  glass,
  shadows,
}: {
  parts: FacadePart[];
  indices: number[];
  floors: React.RefObject<(THREE.Group | null)[]>;
  glass: React.RefObject<(THREE.Mesh | null)[]>;
  shadows: boolean;
}) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    indices.forEach((floorIndex, k) => {
      const group = floors.current[floorIndex];
      const shown = glass.current[floorIndex]?.visible ?? true;
      const y = group ? group.position.y : baseY(HOME_FLOORS[floorIndex]);
      if (shown) matrix.makeTranslation(0, y, 0);
      else matrix.makeScale(0, 0, 0);
      meshes.current.forEach((mesh) => mesh?.setMatrixAt(k, matrix));
    });
    meshes.current.forEach((mesh) => {
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    });
  });
  return (
    <>
      {parts.map((part, i) => (
        <instancedMesh
          key={part.kind}
          ref={(node) => {
            meshes.current[i] = node;
          }}
          args={[part.geometry, FACADE_MATERIAL[part.kind], indices.length]}
          frustumCulled={false}
          castShadow={shadows && part.kind === "white"}
          receiveShadow={shadows}
        />
      ))}
    </>
  );
}

const FLOORS_A = HOME_FLOORS.map((n, i) => (n % 2 === 0 ? i : -1)).filter((i) => i >= 0);
const FLOORS_B = HOME_FLOORS.map((n, i) => (n % 2 === 0 ? -1 : i)).filter((i) => i >= 0);

function Tower({ detail, shadows }: { detail: boolean; shadows: boolean }) {
  const floors = useRef<(THREE.Group | null)[]>([]);
  const glass = useRef<(THREE.Mesh | null)[]>([]);
  const crown = useRef<THREE.Group>(null);
  const slabGeo = useMemo(() => new THREE.BoxGeometry(W + 0.36, 0.14, D + 0.36), []);
  const glassGeo = useMemo(() => new THREE.BoxGeometry(W, FLOOR_H - 0.14, D), []);
  const slabMat = MODEL_WHITE;
  const floorA = useModel(MODELS.floorA, shadows);
  const floorB = useModel(MODELS.floorB, shadows);
  const podium = useModel(MODELS.podium, shadows);
  const crownModel = useModel(MODELS.crown, shadows);
  const partsA = useFacadeParts(floorA);
  const partsB = useFacadeParts(floorB);

  useEffect(
    () => () => {
      [slabGeo, glassGeo].forEach((g) => g.dispose());
    },
    [slabGeo, glassGeo],
  );

  useFrame((_, dt) => {
    const picker = state.mode === "picker";
    HOME_FLOORS.forEach((n, i) => {
      const group = floors.current[i];
      if (!group) return;
      const lifted = picker && n > state.floor ? LIFT : 0;
      group.position.y = THREE.MathUtils.damp(group.position.y, baseY(n) + lifted, 6.5, dt);
      const pane = glass.current[i];
      if (pane) {
        const target = picker && n === state.floor ? 0.001 : 1;
        pane.scale.y = THREE.MathUtils.damp(pane.scale.y, target, 9, dt);
        pane.visible = pane.scale.y > 0.02;
      }
    });
    if (crown.current) crown.current.position.y = THREE.MathUtils.damp(crown.current.position.y, baseY(34) + (picker ? LIFT : 0), 6.5, dt);
  });

  return (
    <group>
      <primitive object={podium} />

      {HOME_FLOORS.map((n, i) => (
        <group
          key={n}
          ref={(node) => {
            floors.current[i] = node;
          }}
          position={[0, baseY(n), 0]}
        >
          <mesh geometry={slabGeo} material={slabMat} position={[0, 0.07, 0]} castShadow={shadows} receiveShadow={shadows} />
          <mesh
            ref={(node) => {
              glass.current[i] = node;
            }}
            geometry={glassGeo}
            material={MODEL_GLASS}
            position={[0, 0.14 + (FLOOR_H - 0.14) / 2, 0]}
            castShadow={shadows}
          />
        </group>
      ))}

      {detail ? (
        <>
          <FacadeInstances parts={partsA} indices={FLOORS_A} floors={floors} glass={glass} shadows={shadows} />
          <FacadeInstances parts={partsB} indices={FLOORS_B} floors={floors} glass={glass} shadows={shadows} />
        </>
      ) : null}
      <OpenFloor />

      <group ref={crown} position={[0, baseY(34), 0]}>
        <primitive object={crownModel} />
      </group>
    </group>
  );
}

/* ---------- Surroundings ---------- */

const HAZE = "#dfe6ea";

/*
  The district behind the quay: a grid of city blocks worked out once from a fixed seed, so it is the same on every
  visit. Each block is a plinth with a few plain white buildings, some with planted roofs; a few blocks are parks.
  Everything is drawn as five instanced meshes, so the whole neighbourhood costs five draw calls.
*/
type Box = { x: number; y: number; z: number; w: number; h: number; d: number };
const DISTRICT = (() => {
  let seed = 97;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const plinths: Box[] = [];
  const buildings: Box[] = [];
  const roofs: Box[] = [];
  const lawns: Box[] = [];
  const trees: Box[] = [];
  const CELL_X = 30;
  const CELL_Z = 26;
  const ROAD = 7;
  for (let row = 0; row < 9; row++) {
    for (let col = -8; col <= 8; col++) {
      const cx = col * CELL_X + (row % 2 ? 4 : 0);
      const cz = -34 - row * CELL_Z;
      // Keep the street behind the tower open so the building reads against the sky from the water.
      if (row === 0 && Math.abs(col) <= 0) continue;
      const bw = CELL_X - ROAD;
      const bd = CELL_Z - ROAD;
      plinths.push({ x: cx, y: 0.1, z: cz, w: bw, h: 0.2, d: bd });
      if (next() < 0.16) {
        lawns.push({ x: cx, y: 0.24, z: cz, w: bw - 2, h: 0.08, d: bd - 2 });
        for (let t = 0; t < 7; t++) trees.push({ x: cx + (next() - 0.5) * (bw - 5), y: 1.5, z: cz + (next() - 0.5) * (bd - 5), w: 2.2 + next(), h: 2.4 + next() * 1.4, d: 2.2 + next() });
        continue;
      }
      const lots = next() < 0.3 ? 2 : 4;
      for (let lot = 0; lot < lots; lot++) {
        const lx = lots === 2 ? 0 : lot % 2 ? 0.25 : -0.25;
        const lz = lots === 2 ? (lot ? 0.25 : -0.25) : lot < 2 ? -0.25 : 0.25;
        const w = (lots === 2 ? bw - 4 : bw / 2 - 3) * (0.72 + next() * 0.28);
        const d = (bd / 2 - 3) * (0.72 + next() * 0.28);
        // Mostly low and mid-rise, a few taller slabs deeper in the city; nothing comes near the tower's height.
        const tall = next() < 0.08 + row * 0.012;
        const h = tall ? 16 + next() * 10 : 3 + next() * next() * 11;
        const x = cx + lx * bw;
        const z = cz + lz * bd;
        buildings.push({ x, y: 0.2 + h / 2, z, w, h, d });
        if (!tall && next() < 0.3) roofs.push({ x, y: 0.2 + h + 0.06, z, w: w - 1.2, h: 0.12, d: d - 1.2 });
      }
    }
  }
  // A line of trees along the promenade.
  for (let x = -250; x <= 250; x += 9) {
    if (Math.abs(x) < 16) continue;
    trees.push({ x: x + next() * 2, y: 1.6, z: -15 + next(), w: 2.4, h: 2.8 + next(), d: 2.4 });
  }
  return { plinths, buildings, roofs, lawns, trees };
})();

function Boxes({ items, color, shadows, cast = true, round = false }: { items: Box[]; color: string; shadows: boolean; cast?: boolean; round?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const m = new THREE.Matrix4();
    items.forEach((item, i) => {
      m.makeScale(item.w, item.h, item.d).setPosition(item.x, item.y, item.z);
      target.setMatrixAt(i, m);
    });
    target.instanceMatrix.needsUpdate = true;
    wake();
  }, [items]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, items.length]} frustumCulled={false} castShadow={shadows && cast} receiveShadow={shadows}>
      {round ? <icosahedronGeometry args={[0.5, 1]} /> : <boxGeometry args={[1, 1, 1]} />}
      <meshLambertMaterial color={color} flatShading={round} />
    </instancedMesh>
  );
}

/** The quay the tower stands on, the promenade, the city behind it and the harbour in front. */
function Harbour({ shadows }: { shadows: boolean }) {
  return (
    <group>
      {/* City ground: streets are simply the gaps between the block plinths. */}
      <mesh position={[0, -0.05, -150]} receiveShadow={shadows}>
        <boxGeometry args={[640, 0.1, 280]} />
        <meshLambertMaterial color="#b4b0a6" />
      </mesh>
      {/* Promenade and quay edge. */}
      <mesh position={[0, -0.02, -3]} receiveShadow={shadows}>
        <boxGeometry args={[640, 0.24, 22]} />
        <meshLambertMaterial color="#e9e2d2" />
      </mesh>
      <mesh position={[0, -0.36, 8.4]}>
        <boxGeometry args={[640, 0.5, 1.2]} />
        <meshLambertMaterial color="#c8bfad" />
      </mesh>
      {/* The harbour. */}
      <mesh position={[0, -0.6, 300]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1600, 600]} />
        <meshStandardMaterial color="#62b6cf" roughness={0.3} metalness={0.15} envMapIntensity={0.55} />
      </mesh>
      <Boxes items={DISTRICT.plinths} color="#d9d3c6" shadows={shadows} cast={false} />
      <Boxes items={DISTRICT.buildings} color="#f6f3ec" shadows={shadows} />
      <Boxes items={DISTRICT.roofs} color="#8fc46f" shadows={shadows} cast={false} />
      <Boxes items={DISTRICT.lawns} color="#9ccc7a" shadows={shadows} cast={false} />
      <Boxes items={DISTRICT.trees} color="#6fae5a" shadows={shadows} round />
    </group>
  );
}

/* ---------- Harbour life: boats, a jetty and promenade furniture, modelled in Blender (harbour-kit.glb) ---------- */

/** One finish per Blender material. Lambert keeps the props cheap; only the glass and the lamp heads differ. */
const PROP_FINISH: Record<string, THREE.Material> = {
  white: new THREE.MeshLambertMaterial({ color: "#f2eee6" }),
  wood: new THREE.MeshLambertMaterial({ color: "#9a7452" }),
  dark: new THREE.MeshLambertMaterial({ color: "#3a3f3d" }),
  sail: new THREE.MeshLambertMaterial({ color: "#fbfaf6", side: THREE.DoubleSide }),
  foliage: new THREE.MeshLambertMaterial({ color: "#6fae5a" }),
  trunk: new THREE.MeshLambertMaterial({ color: "#6b5440" }),
  accent: new THREE.MeshLambertMaterial({ color: "#c69a5a" }),
  lamp: new THREE.MeshBasicMaterial({ color: "#fff1d2" }),
  glass: MODEL_GLASS,
};

type Spot = [x: number, y: number, z: number, turn?: number, scale?: [number, number, number]];
const PROP_SCALE = 0.3;
const WATER_Y = -0.6;
const QUAY_Y = 0.1;
/* True scale makes thin things vanish at this distance, so street furniture is drawn a little chunky, as on an architect's model. */
const LAMP: [number, number, number] = [0.75, 0.34, 0.75];
const BENCH: [number, number, number] = [0.4, 0.4, 0.4];
const BOLLARD: [number, number, number] = [0.45, 0.24, 0.45];
const TREE: [number, number, number] = [0.55, 0.55, 0.55];

/** Where every prop sits. Fixed numbers, so the layout is the same on every visit and costs nothing to work out. */
const PROP_SPOTS: Record<string, Spot[]> = (() => {
  const lamps: Spot[] = [];
  const benches: Spot[] = [];
  const bollards: Spot[] = [];
  const planters: Spot[] = [];
  for (let x = -84; x <= 84; x += 12) {
    lamps.push([x, QUAY_Y, 6.4, 0, LAMP]);
    if (Math.abs(x) > 8) benches.push([x + 6, QUAY_Y, 5.6, 0, BENCH]);
  }
  for (let x = -90; x <= 90; x += 4.5) {
    if (Math.abs(x - 22) > 1.4 && Math.abs(x + 34) > 1.4) bollards.push([x, QUAY_Y, 8, 0, BOLLARD]);
  }
  for (let x = -78; x <= 78; x += 13) {
    if (Math.abs(x) > 14) planters.push([x, QUAY_Y, 2.2, 0, BENCH]);
  }
  const jettyScale: [number, number, number] = [1, PROP_SCALE, 0.45];
  return {
    lamp: lamps,
    bench: benches,
    bollard: bollards,
    planter: planters,
    tree: [-24, 24, -50, 50, -76, 76].map((x): Spot => [x, QUAY_Y, 1.6, x * 0.7, TREE]),
    // Two jetties run out from the quay; the length axis of the model turns to point out over the water.
    jetty: [[22, QUAY_Y - 0.1, 14.6, Math.PI / 2, jettyScale], [-34, QUAY_Y - 0.1, 14.6, Math.PI / 2, jettyScale]],
    yacht: [[24.3, WATER_Y, 15.4, -Math.PI / 2], [-36.3, WATER_Y, 16.2, Math.PI / 2], [64, WATER_Y, 46, 0.35]],
    sailboat: [
      [20.5, WATER_Y, 14.8, -Math.PI / 2],
      [-32.4, WATER_Y, 13.8, -Math.PI / 2],
      [-12, WATER_Y, 42, 0.4],
      [38, WATER_Y, 70, -0.6],
      [-58, WATER_Y, 34, 1.1],
      [6, WATER_Y, 96, 0.2],
    ],
  };
})();

function HarbourProps({ shadows }: { shadows: boolean }) {
  const gltf = useGLTF(MODELS.harbour, false);
  const kinds = useMemo(() => {
    const out: { key: string; geometry: THREE.BufferGeometry; material: THREE.Material; spots: Spot[] }[] = [];
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Multi-material objects load as a group of meshes named after the Blender object.
      const owner = mesh.parent && mesh.parent !== gltf.scene ? mesh.parent.name : mesh.name;
      const spots = PROP_SPOTS[owner];
      if (!spots) return;
      const finish = PROP_FINISH[(mesh.material as THREE.Material).name] ?? PROP_FINISH.white;
      out.push({ key: mesh.uuid, geometry: mesh.geometry, material: finish, spots });
    });
    return out;
  }, [gltf]);
  return (
    <group>
      {kinds.map((k) => (
        <PropInstances key={k.key} geometry={k.geometry} material={k.material} spots={k.spots} shadows={shadows} />
      ))}
    </group>
  );
}

function PropInstances({ geometry, material, spots, shadows }: { geometry: THREE.BufferGeometry; material: THREE.Material; spots: Spot[]; shadows: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach(([x, y, z, turn = 0, scale], i) => {
      const s = scale ?? [PROP_SCALE, PROP_SCALE, PROP_SCALE];
      m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(...s));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    wake();
  }, [spots]);
  const lit = material instanceof THREE.MeshBasicMaterial;
  return <instancedMesh ref={ref} args={[geometry, material, spots.length]} castShadow={shadows && !lit} receiveShadow={shadows && !lit} frustumCulled={false} />;
}

/** A thin veil of haze over the far city: a few still sprites, one draw call. */
function Mist() {
  return (
    <Clouds material={THREE.MeshBasicMaterial} texture={asset("/textures/cloud.png")} limit={24} frustumCulled={false}>
      <Cloud seed={3} segments={12} bounds={[260, 4, 20]} volume={34} smallestVolume={0.6} color="#ffffff" opacity={0.55} fade={500} speed={0} growth={0} position={[0, 14, -250]} />
      <Cloud seed={24} segments={6} bounds={[120, 6, 12]} volume={24} smallestVolume={0.6} color="#ffffff" opacity={0.4} fade={500} speed={0} growth={0} position={[60, 58, -260]} />
    </Clouds>
  );
}

/**
 * The sky the glass and the water reflect: deep blue overhead, paler toward a bright horizon, and the muted
 * tone of the city and the harbour below it. A gradient here is what stops the glass reading as flat paint.
 */
function SkyDome() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      // Canvas y runs top to bottom, the same way the dome runs zenith to nadir.
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#3f7fc4");
      g.addColorStop(0.3, "#7fb0de");
      g.addColorStop(0.46, "#cfe2f1");
      g.addColorStop(0.5, "#f6f1e6");
      g.addColorStop(0.54, "#b9c8c9");
      g.addColorStop(1, "#6f9fae");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh scale={50}>
      <sphereGeometry args={[1, 24, 16]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

/** Mounts only after every model has loaded, then lets the page fade the poster out. */
function Ready() {
  useEffect(() => {
    document.documentElement.classList.add("scene-on");
  }, []);
  return null;
}

/**
 * Shadows are drawn once and kept, because nothing in the city moves. They are redrawn only while the picker is
 * lifting floors apart, and once whenever the quality level changes.
 */
function ShadowBake({ token }: { token: string }) {
  const pending = useRef("");
  useEffect(() => {
    wake();
  }, [token]);
  useFrame((three) => {
    const map = three.gl.shadowMap;
    const lifting = state.mode === "picker" && performance.now() < moving.shadowsUntil;
    if (pending.current !== token || lifting) {
      pending.current = token;
      map.autoUpdate = false;
      map.needsUpdate = true;
    }
  });
  return null;
}

Object.values(MODELS).forEach((url) => useGLTF.preload(url, false));

/* ---------- Camera ---------- */

const START: [number, number, number] = [64, 58, 86];

/*
  The story is one camera move in four holds: the whole building from across the water, the arcade at quay level,
  the homes halfway up, then the crown. Scroll position picks the point on the path; the camera eases to it.
*/
const PATH_WIDE = {
  pos: new THREE.CatmullRomCurve3([new THREE.Vector3(64, 58, 86), new THREE.Vector3(19, 2.6, 23), new THREE.Vector3(14.5, 19, 17), new THREE.Vector3(11, 38.5, 15.5)], false, "catmullrom", 0.4),
  look: new THREE.CatmullRomCurve3([new THREE.Vector3(-4, 12, -22), new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(0, 17.5, 0), new THREE.Vector3(0, 34.2, 0)], false, "catmullrom", 0.4),
};
const PATH_NARROW = {
  pos: new THREE.CatmullRomCurve3([new THREE.Vector3(58, 76, 118), new THREE.Vector3(19, 3, 27), new THREE.Vector3(24, 20, 31), new THREE.Vector3(15, 39.5, 22)], false, "catmullrom", 0.4),
  look: new THREE.CatmullRomCurve3([new THREE.Vector3(0, 12, -14), new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 16.5, 0), new THREE.Vector3(0, 33.6, 0)], false, "catmullrom", 0.4),
};
const smooth = (t: number) => t * t * (3 - 2 * t);

function Rig() {
  const { camera, size } = useThree();
  const pos = useRef(new THREE.Vector3(...START));
  const look = useRef(new THREE.Vector3(-4, 12, -22));
  const offset = useRef({ x: 0, y: 0 });
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const wide = size.width >= 900;
    const picker = state.mode === "picker";
    let ox = 0;
    let oy = 0;
    if (picker) {
      const y = baseY(state.floor);
      a.set(wide ? 9.5 : 8.5, y + 8.5, wide ? 12.5 : 13.5);
      b.set(0, y + 0.6, 0);
      // Narrow screens see less of the width, so the camera backs away along its own line of sight.
      if (!wide) a.sub(b).multiplyScalar(1.25).add(b);
      ox = wide ? 0.21 : 0;
      oy = wide ? 0.02 : -0.24;
    } else {
      const path = wide ? PATH_WIDE : PATH_NARROW;
      // Each hold eases in and out, so the move rests where the words are and travels between them.
      const scaled = Math.min(0.9999, Math.max(0, state.progress)) * 3;
      const t = (Math.floor(scaled) + smooth(scaled % 1)) / 3;
      path.pos.getPoint(t, a);
      path.look.getPoint(t, b);
      // The opening frame carries the largest headline, so the tower starts further right and settles as the story begins.
      ox = wide ? 0.17 + 0.11 * (1 - smooth(Math.min(1, scaled))) : 0;
      // On a phone the words sit low, so the building is framed in the upper part of the screen.
      oy = wide ? 0 : -0.13;
    }
    const k = picker ? 4.2 : 3;
    pos.current.set(
      THREE.MathUtils.damp(pos.current.x, a.x, k, dt),
      THREE.MathUtils.damp(pos.current.y, a.y, k, dt),
      THREE.MathUtils.damp(pos.current.z, a.z, k, dt),
    );
    look.current.set(
      THREE.MathUtils.damp(look.current.x, b.x, k, dt),
      THREE.MathUtils.damp(look.current.y, b.y, k, dt),
      THREE.MathUtils.damp(look.current.z, b.z, k, dt),
    );
    camera.position.copy(pos.current);
    camera.lookAt(look.current);
    offset.current.x = THREE.MathUtils.damp(offset.current.x, ox, 3, dt);
    offset.current.y = THREE.MathUtils.damp(offset.current.y, oy, 3, dt);
    (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, -offset.current.x * size.width, -offset.current.y * size.height, size.width, size.height);
    // Still travelling? Then the next frame is wanted. Once the camera has arrived the scene stops drawing.
    moving.until = pos.current.distanceToSquared(a) + look.current.distanceToSquared(b) > 0.0004 ? performance.now() + 400 : moving.until;
  });
  return null;
}

/**
 * Draws only while something is changing: the page is scrolling, the picker changed, or the camera is still travelling.
 * A resting scene costs nothing. It also watches its own frame times and, on a machine that cannot keep up,
 * first drops the fine detail and then hands the page back to the still picture.
 */
function Pulse({ onSlow }: { onSlow: (level: 1 | 2) => void }) {
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => {
    let frame = 0;
    let last = 0;
    let slow = 0;
    let level = 0;
    const onWake = () => wake();
    const loop = (now: number) => {
      if (state.active && !document.hidden && now < moving.until) {
        if (last) {
          const dt = now - last;
          // Count frames slower than about 14 a second while the scene is moving. Gaps of half a second or more are
          // the browser pausing a covered or background window, not a slow machine, so they are left out.
          if (dt < 500) {
            slow = dt > (level === 0 ? 70 : 140) ? slow + 1 : Math.max(0, slow - 0.25);
            if (slow > (level === 0 ? 8 : 16) && level < 2) {
              level += 1;
              slow = 0;
              onSlow(level as 1 | 2);
            }
          }
        }
        last = now;
        invalidate();
      } else {
        last = 0;
      }
      frame = requestAnimationFrame(loop);
    };
    wake(2500);
    frame = requestAnimationFrame(loop);
    window.addEventListener("scroll", onWake, { passive: true });
    window.addEventListener("resize", onWake);
    window.addEventListener("pointerdown", onWake, { passive: true });
    window.addEventListener("pointermove", onWake, { passive: true });
    window.addEventListener("keydown", onWake);
    window.addEventListener("orrin:url", onWake);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onWake);
      window.removeEventListener("resize", onWake);
      window.removeEventListener("pointerdown", onWake);
      window.removeEventListener("pointermove", onWake);
      window.removeEventListener("keydown", onWake);
      window.removeEventListener("orrin:url", onWake);
    };
  }, [invalidate, onSlow]);
  return null;
}

/** Integrated and older graphics start on the light setting; everything else starts on the full one. */
function lightGraphics(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const renderer = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    const weak = /Intel\(R\) (U?HD|HD) Graphics|Mali-[GT]\d|Adreno \(TM\) [3-5]\d\d|PowerVR|swiftshader/i.test(renderer);
    return weak || (navigator.hardwareConcurrency ?? 4) <= 4;
  } catch {
    return true;
  }
}

export default function TowerScene({ onGiveUp }: { onGiveUp: () => void }) {
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [light] = useState(lightGraphics);
  // Light setting: one device pixel per CSS pixel and no smoothing pass. The facade detail is instanced, so both keep it.
  const [dpr, setDpr] = useState(() => (light || coarse ? 1 : Math.min(window.devicePixelRatio, 1.5)));
  const [detail, setDetail] = useState(true);
  // Shadows carry the model look. They are drawn once and kept, so they cost almost nothing per frame.
  const [shadows, setShadows] = useState(true);
  const onSlow = useMemo(
    () => (level: 1 | 2) => {
      // ?force3d is the test switch: it keeps full quality so the scene can be checked on a software renderer.
      if (/[?&]force3d\b/.test(window.location.search)) return;
      if (level === 1) {
        setDpr(light ? 0.8 : 1);
        setDetail(false);
        if (light) setShadows(false);
      } else {
        onGiveUp();
      }
    },
    [onGiveUp, light],
  );

  return (
    <Canvas
      frameloop="demand"
      shadows={shadows}
      dpr={dpr}
      gl={{ antialias: !coarse && !light, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false }}
      camera={{ fov: 32, near: 0.5, far: 900, position: START }}
      eventSource={document.body}
      eventPrefix="client"
      aria-hidden="true"
    >
      <Pulse onSlow={onSlow} />
      <ShadowBake token={`${shadows}-${detail}-${dpr}`} />
      <Rig />
      <Studio shadows={shadows} />
      <fog attach="fog" args={[HAZE, 240, 760]} />
      {/* What the glass and the water reflect: a clear morning sky, a bright band at the horizon, a warm sun. */}
      <Environment resolution={128} frames={1}>
        <SkyDome />
        <Lightformer form="rect" intensity={1.6} color="#f4f1ea" position={[0, -1, -12]} scale={[60, 6, 1]} />
        <Lightformer form="circle" intensity={6} color="#fff0d6" position={[10, 7, 8]} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#dbe9f5" position={[-10, 6, 4]} scale={[14, 10, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Tower detail={detail} shadows={shadows} />
        <Harbour shadows={shadows} />
        <HarbourProps shadows={shadows} />
        <Mist />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
