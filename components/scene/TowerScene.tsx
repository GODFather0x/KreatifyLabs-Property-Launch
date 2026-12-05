"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor, useGLTF } from "@react-three/drei";
import { PLATE, TOWER, type Unit } from "@/lib/tower";
import { scene as state, sceneVersion, subscribeScene } from "@/lib/sceneStore";

/* Scene palette. The picture has its own colours, separate from the interface tokens. */
const C = {
  dayTop: "#86b4d6",
  dayHorizon: "#f4dfcd",
  duskTop: "#171c3a",
  duskHorizon: "#e2865a",
  sunDay: "#fff2da",
  sunDusk: "#ffb27c",
  slab: "#cbc6ba",
  glass: "#5d8a8a",
    quay: "#aaa69b",
  water: "#1b3a45",
  lit: "#ffd696",
  avail: "#2f9e6f",
  reserved: "#d9a23a",
  sold: "#7c8782",
  accent: "#f0703a",
} as const;

const W = PLATE.w / 100; // 6 units wide
const D = PLATE.h / 100; // 3.6 units deep
const FLOOR_H = 1;
const LIFT = 2.6;
const HOME_FLOORS = Array.from({ length: TOWER.lastHomeFloor - TOWER.firstHomeFloor + 1 }, (_, i) => TOWER.firstHomeFloor + i);
const baseY = (floor: number) => (floor - 1) * FLOOR_H;
const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/* ---------- Sky ---------- */

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  varying vec3 vDir;
  void main() {
    float h = max(vDir.y, 0.0);
    vec3 col = mix(uHorizon, uTop, pow(h, 0.5));
    float d = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
    col += uSunCol * (pow(d, 900.0) * 2.2 + pow(d, 60.0) * 0.35 + pow(d, 6.0) * 0.12);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function Atmosphere() {
  const sky = useRef<THREE.ShaderMaterial>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const fog = useRef<THREE.Fog>(null);
  const colours = useMemo(
    () => ({
      dayTop: new THREE.Color(C.dayTop),
      dayHorizon: new THREE.Color(C.dayHorizon),
      duskTop: new THREE.Color(C.duskTop),
      duskHorizon: new THREE.Color(C.duskHorizon),
      sunDay: new THREE.Color(C.sunDay),
      sunDusk: new THREE.Color(C.sunDusk),
    }),
    [],
  );
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color(C.dayTop) },
      uHorizon: { value: new THREE.Color(C.dayHorizon) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.4, -0.75) },
      uSunCol: { value: new THREE.Color(C.sunDay) },
    }),
    [],
  );
  const white = useMemo(() => new THREE.Color("#ffffff"), []);
  const time = useRef(0);

  useFrame((_, dt) => {
    const target = smooth(0.42, 0.9, state.progress);
    time.current = THREE.MathUtils.damp(time.current, target, 3, dt);
    const t = time.current;
    uniforms.uTop.value.lerpColors(colours.dayTop, colours.duskTop, t);
    uniforms.uHorizon.value.lerpColors(colours.dayHorizon, colours.duskHorizon, t);
    uniforms.uSunCol.value.lerpColors(colours.sunDay, colours.sunDusk, t);
    const elevation = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(27, 2.5, t));
    const azimuth = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(52, 12, t));
    uniforms.uSunDir.value.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    fog.current?.color.copy(uniforms.uHorizon.value).lerp(uniforms.uTop.value, 0.25);
    if (sun.current) {
      sun.current.position.copy(uniforms.uSunDir.value).multiplyScalar(120);
      sun.current.color.copy(uniforms.uSunCol.value);
      sun.current.intensity = THREE.MathUtils.lerp(2.1, 1.5, t);
    }
    if (hemi.current) {
      hemi.current.color.copy(uniforms.uTop.value).lerp(white, 0.45);
      hemi.current.intensity = THREE.MathUtils.lerp(0.85, 0.55, t);
    }
    litUniform.value = smooth(0.35, 1, t);
  });

  return (
    <>
      <fog ref={fog} attach="fog" args={[C.dayHorizon, 48, 300]} />
      <mesh scale={420} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 16]} />
        <shaderMaterial ref={sky} args={[{ uniforms, vertexShader: skyVertex, fragmentShader: skyFragment }]} side={THREE.BackSide} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <hemisphereLight ref={hemi} args={["#ffffff", "#b9b3a6", 1.4]} />
      <directionalLight
        ref={sun}
        intensity={3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={46}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={260}
      />
      {/* A soft fill from the camera side so the shaded facade keeps its detail. */}
      <directionalLight position={[30, 20, 60]} intensity={0.55} color="#cfe0ee" />
    </>
  );
}

/** Shared by every lit-window material so one write per frame updates them all. */
const litUniform = { value: 0 };

/* ---------- Tower ---------- */

function useWindowTexture(seed: number) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 8;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const random = seeded(seed);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 96, 8);
      for (let i = 0; i < 12; i += 1) {
        if (random() > 0.46) continue;
        const warm = 120 + Math.floor(random() * 135);
        ctx.fillStyle = `rgb(${warm}, ${Math.floor(warm * 0.8)}, ${Math.floor(warm * 0.5)})`;
        ctx.fillRect(i * 8 + 1, 1, 6, 6.5);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.magFilter = THREE.NearestFilter;
    texture.repeat.set(1, 1);
    return texture;
  }, [seed]);
}

function useGlassMaterial(seed: number) {
  const map = useWindowTexture(seed);
  return useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      color: C.glass,
      roughness: 0.06,
      metalness: 0.9,
      envMapIntensity: 1.6,
      emissive: new THREE.Color(C.lit),
      emissiveMap: map,
      emissiveIntensity: 0,
    });
    material.onBeforeRender = () => {
      material.emissiveIntensity = litUniform.value * 1.5;
    };
    return material;
  }, [map]);
}

const MODELS = {
  floorA: "/models/floor-a.glb",
  floorB: "/models/floor-b.glb",
  podium: "/models/podium.glb",
  crown: "/models/crown.glb",
  context: "/models/context.glb",
} as const;

/** Prepares a Blender-built model: shadows on, and lamps and lit rooms tied to the time of day. */
function useModel(url: string, shadows: boolean) {
  const gltf = useGLTF(url, false);
  return useMemo(() => {
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as THREE.MeshStandardMaterial;
      mesh.castShadow = shadows && !material.transparent;
      mesh.receiveShadow = shadows;
      if (material.name === "Glow") {
        material.onBeforeRender = () => {
          material.emissiveIntensity = 0.35 + litUniform.value * 2.6;
        };
      }
      // Neighbours stay quiet so the tower and the text in front of them read first.
      if (material.name === "CityGlass" && url === MODELS.context) {
        material.color.set("#7f949b");
        material.metalness = 0.2;
        material.roughness = 0.5;
      }
    });
    return gltf.scene;
  }, [gltf, shadows, url]);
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
          <meshStandardMaterial color={C.slab} roughness={0.8} />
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
  const slabMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.slab, roughness: 0.7 }), []);
  const glassA = useGlassMaterial(11);
  const glassB = useGlassMaterial(29);
  const glassC = useGlassMaterial(47);
  const glassMats = [glassA, glassB, glassC];
  const floorA = useModel(MODELS.floorA, shadows);
  const floorB = useModel(MODELS.floorB, shadows);
  const podium = useModel(MODELS.podium, shadows);
  const crownModel = useModel(MODELS.crown, shadows);
  const facades = useMemo(() => HOME_FLOORS.map((n) => (n % 2 === 0 ? floorA : floorB).clone()), [floorA, floorB]);

  useEffect(
    () => () => {
      [slabGeo, glassGeo].forEach((g) => g.dispose());
      [slabMat, glassA, glassB, glassC].forEach((m) => {
        m.emissiveMap?.dispose();
        m.dispose();
      });
    },
    [slabGeo, glassGeo, slabMat, glassA, glassB, glassC],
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
            material={glassMats[n % 3]}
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

function Harbour({ shadows }: { shadows: boolean }) {
  const context = useModel(MODELS.context, shadows);
  return (
    <>
      <primitive object={context} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.7, 0]}>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color={C.water} roughness={0.14} metalness={0.9} envMapIntensity={1.7} />
      </mesh>
    </>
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

interface Shot {
  at: number;
  pos: [number, number, number];
  look: [number, number, number];
}

/** One continuous take from the water to the roof, keyed to story progress. */
const SHOTS: Shot[] = [
  { at: 0, pos: [20, 4, 64], look: [0, 17, 0] },
  { at: 0.1, pos: [15, 2.2, 30], look: [0, 6, 0] },
  { at: 0.25, pos: [9.5, 1.5, 12.5], look: [0, 1.6, 0] },
  { at: 0.5, pos: [-12.5, 6.5, 14], look: [0, 3.2, 0] },
  { at: 0.75, pos: [14, 19, 15], look: [0, 17.5, 0] },
  { at: 1, pos: [-9.5, 40.5, -16], look: [0.5, 34.3, 0] },
];

function Rig() {
  const { camera, size } = useThree();
  const pos = useRef(new THREE.Vector3(...SHOTS[0].pos));
  const look = useRef(new THREE.Vector3(...SHOTS[0].look));
  const offset = useRef({ x: 0, y: 0 });
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const c = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const wide = size.width >= 900;
    let wantX = 0;
    let wantY = 0;
    if (state.mode === "picker") {
      const y = baseY(state.floor);
      a.set(wide ? 9.5 : 8.5, y + 8.5, wide ? 12.5 : 13.5);
      b.set(0, y + 0.6, 0);
      wantX = wide ? 0.21 : 0;
      wantY = wide ? 0.02 : -0.24;
    } else {
      const p = THREE.MathUtils.clamp(state.progress, 0, 1);
      let i = 0;
      while (i < SHOTS.length - 2 && p > SHOTS[i + 1].at) i += 1;
      const from = SHOTS[i];
      const to = SHOTS[i + 1];
      const t = smooth(0, 1, (p - from.at) / (to.at - from.at));
      a.set(...from.pos).lerp(c.set(...to.pos), t);
      b.set(...from.look).lerp(c.set(...to.look), t);
      wantX = wide ? 0.2 : 0;
      wantY = wide ? 0 : p < 0.08 ? 0.46 : -0.16;
    }
    // Narrow screens see less of the width, so the camera backs away along its own line of sight.
    if (!wide) a.sub(b).multiplyScalar(state.mode === "picker" ? 1.25 : 1.5).add(b);
    const k = state.mode === "picker" ? 4.2 : 3.4;
    pos.current.x = THREE.MathUtils.damp(pos.current.x, a.x, k, dt);
    pos.current.y = THREE.MathUtils.damp(pos.current.y, a.y, k, dt);
    pos.current.z = THREE.MathUtils.damp(pos.current.z, a.z, k, dt);
    look.current.x = THREE.MathUtils.damp(look.current.x, b.x, k, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, b.y, k, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, b.z, k, dt);
    camera.position.copy(pos.current);
    camera.lookAt(look.current);
    offset.current.x = THREE.MathUtils.damp(offset.current.x, wantX, 3, dt);
    offset.current.y = THREE.MathUtils.damp(offset.current.y, wantY, 3, dt);
    (camera as THREE.PerspectiveCamera).setViewOffset(
      size.width,
      size.height,
      -offset.current.x * size.width,
      -offset.current.y * size.height,
      size.width,
      size.height,
    );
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
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 34, near: 0.5, far: 900, position: SHOTS[0].pos }}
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
      <Atmosphere />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={["#8fb0c8"]} />
        <Lightformer form="rect" intensity={3.2} color="#fff3e0" position={[6, 4, -8]} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#bcd4e6" position={[-8, 6, 6]} scale={[10, 8, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#e9a878" position={[0, -3, -6]} scale={[20, 2, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Tower detail={detail} shadows={!coarse} />
        <Harbour shadows={!coarse} />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
