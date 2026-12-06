"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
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
      <hemisphereLight args={["#dcebf8", "#a79f8e", 0.85]} />
      {/* Low morning sun from the harbour side: warm on the faces it reaches, long soft shadows. */}
      <directionalLight position={[52, 46, 38]} intensity={3.7} color="#fff0d8" castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-30, 30, 50, -10, 1, 260]} />
      </directionalLight>
      <directionalLight position={[-30, 20, -20]} intensity={0.55} color="#cfe0f2" />
    </>
  );
}

/* ---------- Tower ---------- */

const MODEL_WHITE = new THREE.MeshStandardMaterial({ color: "#f1ece2", roughness: 0.78 });
const MODEL_GLASS = new THREE.MeshStandardMaterial({ color: "#6f93ad", roughness: 0.06, metalness: 0.9, envMapIntensity: 1.35 });
const MODEL_CLEAR = new THREE.MeshStandardMaterial({ color: "#e6eef2", roughness: 0.1, transparent: true, opacity: 0.32 });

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

const HAZE = "#dfe6ea";

/* Fixed pseudo-random layout, worked out once, so the skyline is the same on every visit. */
const SHORE_BLOCKS = (() => {
  let seed = 41;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 70 }, () => {
    const h = 3 + next() * next() * 26;
    return { x: -230 + next() * 460, z: -150 - next() * 90, w: 5 + next() * 9, d: 5 + next() * 9, h };
  });
})();

/** The far shore: a low skyline of plain blocks that the haze turns into a silhouette. */
function FarShore() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const blocks = SHORE_BLOCKS;
  useEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const m = new THREE.Matrix4();
    blocks.forEach((block, i) => {
      m.makeScale(block.w, block.h, block.d).setPosition(block.x, block.h / 2 - 0.4, block.z);
      target.setMatrixAt(i, m);
    });
    target.instanceMatrix.needsUpdate = true;
  }, [blocks]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, blocks.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#b9c6cf" roughness={0.9} />
    </instancedMesh>
  );
}

/** The quay the tower stands on, and the harbour running out to a hazed horizon. */
function Harbour({ shadows }: { shadows: boolean }) {
  return (
    <group>
      <mesh position={[-18, -0.2, -2]} receiveShadow={shadows}>
        <boxGeometry args={[110, 0.4, 20]} />
        <meshStandardMaterial color="#ddd5c5" roughness={0.95} />
      </mesh>
      <mesh position={[-18, -0.5, -2]}>
        <boxGeometry args={[111.2, 0.3, 21.2]} />
        <meshStandardMaterial color="#c9c0ae" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.66, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[700, 64]} />
        <meshStandardMaterial color="#6f9bb6" roughness={0.12} metalness={0.6} envMapIntensity={1.15} />
      </mesh>
      <FarShore />
    </group>
  );
}

/** A bank of sea mist along the far water and a thin veil behind the crown: a handful of still sprites, one draw call. */
function Mist() {
  return (
    <Clouds material={THREE.MeshBasicMaterial} texture={asset("/textures/cloud.png")} limit={40} frustumCulled={false}>
      <Cloud seed={3} segments={14} bounds={[190, 3, 16]} volume={24} smallestVolume={0.6} color="#ffffff" opacity={0.9} fade={400} speed={0} growth={0} position={[0, 4, -118]} />
      <Cloud seed={11} segments={8} bounds={[120, 2, 10]} volume={14} smallestVolume={0.6} color="#fbf8f1" opacity={0.65} fade={300} speed={0} growth={0} position={[-30, 2.5, -62]} />
      <Cloud seed={24} segments={6} bounds={[90, 6, 12]} volume={22} smallestVolume={0.6} color="#ffffff" opacity={0.5} fade={400} speed={0} growth={0} position={[30, 44, -150]} />
    </Clouds>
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

const START: [number, number, number] = [36, 15, 60];

/*
  The story is one camera move in four holds: the whole building from across the water, the arcade at quay level,
  the homes halfway up, then the crown. Scroll position picks the point on the path; the camera eases to it.
*/
const PATH_WIDE = {
  pos: new THREE.CatmullRomCurve3([new THREE.Vector3(36, 15, 60), new THREE.Vector3(17, 2.6, 21), new THREE.Vector3(14.5, 19, 17), new THREE.Vector3(11, 38.5, 15.5)], false, "catmullrom", 0.4),
  look: new THREE.CatmullRomCurve3([new THREE.Vector3(0, 16.5, 0), new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(0, 17.5, 0), new THREE.Vector3(0, 34.2, 0)], false, "catmullrom", 0.4),
};
const PATH_NARROW = {
  pos: new THREE.CatmullRomCurve3([new THREE.Vector3(34, 17, 96), new THREE.Vector3(19, 3, 27), new THREE.Vector3(17, 19, 22), new THREE.Vector3(13, 39, 19)], false, "catmullrom", 0.4),
  look: new THREE.CatmullRomCurve3([new THREE.Vector3(0, 17, 0), new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 16.5, 0), new THREE.Vector3(0, 33.6, 0)], false, "catmullrom", 0.4),
};
const smooth = (t: number) => t * t * (3 - 2 * t);

function Rig() {
  const { camera, size } = useThree();
  const pos = useRef(new THREE.Vector3(...START));
  const look = useRef(new THREE.Vector3(0, 16.5, 0));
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
      ox = wide ? 0.17 : 0;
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
          if (dt < 500) slow = dt > 70 ? slow + 1 : Math.max(0, slow - 0.25);
          if (slow > 10 && level < 2) {
            level += 1;
            slow = 0;
            onSlow(level as 1 | 2);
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

export default function TowerScene({ onGiveUp }: { onGiveUp: () => void }) {
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  // Start modest: one device pixel per CSS pixel on phones, a little more on desktops. Shadows only on capable desktops.
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, coarse ? 1 : 1.5));
  const [detail, setDetail] = useState(true);
  const [shadows, setShadows] = useState(() => !coarse && (navigator.hardwareConcurrency ?? 4) >= 8);
  const onSlow = useMemo(
    () => (level: 1 | 2) => {
      if (level === 1) {
        setDpr(1);
        setDetail(false);
        setShadows(false);
      } else {
        onGiveUp();
      }
    },
    [onGiveUp],
  );

  return (
    <Canvas
      frameloop="demand"
      shadows={shadows}
      dpr={dpr}
      gl={{ antialias: !coarse, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false }}
      camera={{ fov: 32, near: 0.5, far: 900, position: START }}
      eventSource={document.body}
      eventPrefix="client"
      aria-hidden="true"
    >
      <Pulse onSlow={onSlow} />
      <Rig />
      <Studio shadows={shadows} />
      <fog attach="fog" args={[HAZE, 120, 420]} />
      {/* What the glass and the water reflect: a clear morning sky, a bright band at the horizon, a warm sun. */}
      <Environment resolution={64} frames={1}>
        <color attach="background" args={["#9cc0e2"]} />
        <Lightformer form="rect" intensity={1.6} color="#f4f1ea" position={[0, -1, -12]} scale={[60, 6, 1]} />
        <Lightformer form="circle" intensity={6} color="#fff0d6" position={[10, 7, 8]} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#dbe9f5" position={[-10, 6, 4]} scale={[14, 10, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Tower detail={detail} shadows={shadows} />
        <Harbour shadows={shadows} />
        <Mist />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
