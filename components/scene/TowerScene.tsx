"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor, useGLTF } from "@react-three/drei";
import { PLATE, TOWER, type Unit } from "@/lib/tower";
import { scene as state, sceneVersion, subscribeScene } from "@/lib/sceneStore";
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
      <hemisphereLight args={["#ffffff", "#8a8f8c", 1.25]} />
      <directionalLight position={[38, 70, 44]} intensity={2.6} castShadow={shadows} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-26, 26, 46, -8, 1, 240]} />
      </directionalLight>
      <directionalLight position={[-30, 20, -20]} intensity={0.5} color="#dfe8f2" />
    </>
  );
}

/* ---------- Tower ---------- */

const MODEL_WHITE = new THREE.MeshStandardMaterial({ color: "#eeebe4", roughness: 0.82 });
const MODEL_GLASS = new THREE.MeshStandardMaterial({ color: "#7f8e8f", roughness: 0.18, metalness: 0.35, envMapIntensity: 1.1 });
const MODEL_CLEAR = new THREE.MeshStandardMaterial({ color: "#dfe7e7", roughness: 0.1, transparent: true, opacity: 0.35 });

const MODELS = {
  floorA: asset("/models/floor-a.glb"),
  floorB: asset("/models/floor-b.glb"),
  podium: asset("/models/podium.glb"),
  crown: asset("/models/crown.glb"),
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
  const facades = useMemo(() => HOME_FLOORS.map((n) => (n % 2 === 0 ? floorA : floorB).clone()), [floorA, floorB]);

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
        const facade = group.children[2];
        if (facade) facade.visible = pane.visible;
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
          {detail ? <primitive object={facades[i]} /> : null}
        </group>
      ))}

      <OpenFloor />

      <group ref={crown} position={[0, baseY(34), 0]}>
        <primitive object={crownModel} />
      </group>
    </group>
  );
}

/* ---------- Surroundings ---------- */

function Plinth({ shadows }: { shadows: boolean }) {
  return (
    <mesh position={[0, -0.2, 0]} receiveShadow={shadows}>
      <cylinderGeometry args={[13, 13.4, 0.4, 72]} />
      <meshStandardMaterial color="#d8d4cb" roughness={0.9} />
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

Object.values(MODELS).forEach((url) => useGLTF.preload(url, false));

/* ---------- Camera ---------- */

const START: [number, number, number] = [16, 30, 26];

function Rig() {
  const { camera, size } = useThree();
  const pos = useRef(new THREE.Vector3(...START));
  const look = useRef(new THREE.Vector3(0, 17, 0));
  const offset = useRef({ x: 0, y: 0 });
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const wide = size.width >= 900;
    const y = baseY(state.floor);
    a.set(wide ? 9.5 : 8.5, y + 8.5, wide ? 12.5 : 13.5);
    b.set(0, y + 0.6, 0);
    // Narrow screens see less of the width, so the camera backs away along its own line of sight.
    if (!wide) a.sub(b).multiplyScalar(1.25).add(b);
    const k = 4.2;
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
    offset.current.x = THREE.MathUtils.damp(offset.current.x, wide ? 0.21 : 0, 3, dt);
    offset.current.y = THREE.MathUtils.damp(offset.current.y, wide ? 0.02 : -0.24, 3, dt);
    (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, -offset.current.x * size.width, -offset.current.y * size.height, size.width, size.height);
  });
  return null;
}

/** Renders only while a section that shows the scene is on screen and the tab is visible. */
function Pulse() {
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      if (state.active && !document.hidden) invalidate();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [invalidate]);
  return null;
}

export default function TowerScene() {
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
  const [detail, setDetail] = useState(true);

  return (
    <Canvas
      frameloop="demand"
      shadows={!coarse}
      dpr={dpr}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 34, near: 0.5, far: 600, position: START }}
      eventSource={document.body}
      eventPrefix="client"
      aria-hidden="true"
    >
      <PerformanceMonitor
        bounds={() => [38, 70]}
        onDecline={() => {
          setDpr(1);
          setDetail(false);
        }}
      />
      <Pulse />
      <Rig />
      <Studio shadows={!coarse} />
      <Environment resolution={64} frames={1}>
        <color attach="background" args={["#cfd4d2"]} />
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[6, 6, -8]} scale={[16, 8, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e6eef4" position={[-8, 4, 6]} scale={[10, 8, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Tower detail={detail} shadows={!coarse} />
        <Plinth shadows={!coarse} />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
