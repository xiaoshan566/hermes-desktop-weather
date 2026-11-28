import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  resolveSeason,
  type ResolvedSeason,
  type WeatherSettings,
} from "../core/weather";

// Particle volume around the camera's focus point.
const HALF_W = 70;
const TOP = 46;

type ControlsLike = { target: THREE.Vector3 } | null;

function useFocus(): () => THREE.Vector3 {
  const controls = useThree((s) => s.controls) as unknown as ControlsLike;
  const camera = useThree((s) => s.camera);
  const v = useRef(new THREE.Vector3());
  return () => {
    if (controls?.target) v.current.copy(controls.target);
    else v.current.set(camera.position.x, 0, camera.position.z);
    return v.current;
  };
}

/** Soft round sprite generated in-memory (no network fetch — strict CSP). */
function makeDotTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.55, "rgba(255,255,255,0.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Leaf / petal shaped sprite. */
function makePetalTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.translate(32, 32);
  g.rotate(-0.6);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── Rain ──────────────────────────────────────────────────────────────────

function Rain({
  count,
  wind,
  heavy,
}: {
  count: number;
  wind: number;
  heavy: boolean;
}): React.JSX.Element {
  const focus = useFocus();
  const len = heavy ? 1.5 : 1.1;
  const geometryRef = useRef<THREE.BufferGeometry>(null);
  const rainRef = useRef<{
    drops: Float32Array;
    position: THREE.BufferAttribute;
  }>(null);
  useEffect(() => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    const positions = new Float32Array(count * 6);
    const drops = new Float32Array(count * 4); // x, y, z, speed
    for (let i = 0; i < count; i++) {
      drops[i * 4] = (Math.random() * 2 - 1) * HALF_W;
      drops[i * 4 + 1] = Math.random() * TOP;
      drops[i * 4 + 2] = (Math.random() * 2 - 1) * HALF_W;
      drops[i * 4 + 3] = (heavy ? 42 : 34) + Math.random() * 10;
    }
    const position = new THREE.BufferAttribute(positions, 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geometry.setAttribute("position", position);
    rainRef.current = { drops, position };
  }, [count, heavy]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (!rainRef.current) return;
    const { drops, position } = rainRef.current;
    const f = focus();
    const pos = position.array;
    const wx = wind * 9;
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      drops[o + 1] -= drops[o + 3] * dt;
      drops[o] += wx * dt;
      if (drops[o + 1] < 0) {
        drops[o + 1] = TOP + Math.random() * 6;
        drops[o] = (Math.random() * 2 - 1) * HALF_W;
        drops[o + 2] = (Math.random() * 2 - 1) * HALF_W;
      }
      if (drops[o] > HALF_W) drops[o] -= HALF_W * 2;
      const x = f.x + drops[o];
      const y = drops[o + 1];
      const z = f.z + drops[o + 2];
      const p = i * 6;
      pos[p] = x;
      pos[p + 1] = y;
      pos[p + 2] = z;
      pos[p + 3] = x - (wx / drops[o + 3]) * len;
      pos[p + 4] = y + len;
      pos[p + 5] = z;
    }
    position.needsUpdate = true;
  });

  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry ref={geometryRef} />
      <lineBasicMaterial
        color={heavy ? "#c4d2e2" : "#b5c8dd"}
        transparent
        opacity={heavy ? 0.6 : 0.5}
        depthWrite={false}
        fog={false}
      />
    </lineSegments>
  );
}

// ── Snow / petals / leaves (sprite particles) ───────────────────────────────

type FlakeKind = "snow" | "petal" | "leaf";

const FLAKE_COLORS: Record<FlakeKind, string[]> = {
  snow: ["#ffffff", "#f4f8ff", "#eef4ff"],
  petal: ["#ffc4d6", "#ffb3c9", "#ffd9e4", "#ffffff"],
  leaf: ["#e0782a", "#c9452b", "#e6b422", "#b5651d", "#d9952e"],
};

function Flakes({
  kind,
  count,
  wind,
}: {
  kind: FlakeKind;
  count: number;
  wind: number;
}): React.JSX.Element {
  const focus = useFocus();
  const geometryRef = useRef<THREE.BufferGeometry>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  const flakesRef = useRef<{
    data: Float32Array;
    position: THREE.BufferAttribute;
  }>(null);
  useEffect(() => {
    const material = materialRef.current;
    if (!material) return;
    const texture = kind === "snow" ? makeDotTexture() : makePetalTexture();
    material.map = texture;
    material.needsUpdate = true;
    return () => texture.dispose();
  }, [kind]);

  useEffect(() => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const data = new Float32Array(count * 6); // x, y, z, speed, phase, swayAmp
    const palette = FLAKE_COLORS[kind].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      data[i * 6] = (Math.random() * 2 - 1) * HALF_W;
      data[i * 6 + 1] = Math.random() * TOP;
      data[i * 6 + 2] = (Math.random() * 2 - 1) * HALF_W;
      data[i * 6 + 3] =
        kind === "snow" ? 2 + Math.random() * 2 : 1.4 + Math.random() * 1.4;
      data[i * 6 + 4] = Math.random() * Math.PI * 2;
      data[i * 6 + 5] = kind === "snow" ? 0.6 : 1.4 + Math.random();
      const col = palette[(Math.random() * palette.length) | 0];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const position = new THREE.BufferAttribute(positions, 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geometry.setAttribute("position", position);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    flakesRef.current = { data, position };
  }, [count, kind]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    if (!flakesRef.current) return;
    const { data, position } = flakesRef.current;
    const f = focus();
    const pos = position.array;
    const wx = wind * (kind === "snow" ? 3 : 4.5);
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      data[o + 1] -= data[o + 3] * dt;
      data[o] += wx * dt;
      if (data[o + 1] < 0) {
        data[o + 1] = TOP + Math.random() * 4;
        data[o] = (Math.random() * 2 - 1) * HALF_W;
        data[o + 2] = (Math.random() * 2 - 1) * HALF_W;
      }
      if (data[o] > HALF_W) data[o] -= HALF_W * 2;
      const ph = data[o + 4];
      const amp = data[o + 5];
      pos[i * 3] = f.x + data[o] + Math.sin(t * 0.9 + ph) * amp;
      pos[i * 3 + 1] = data[o + 1];
      pos[i * 3 + 2] = f.z + data[o + 2] + Math.cos(t * 0.7 + ph) * amp * 0.6;
    }
    position.needsUpdate = true;
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geometryRef} />
      <pointsMaterial
        ref={materialRef}
        size={kind === "snow" ? 0.32 : 0.42}
        sizeAttenuation
        vertexColors
        transparent
        alphaTest={0.02}
        depthWrite={false}
        opacity={kind === "snow" ? 0.95 : 0.9}
      />
    </points>
  );
}

// ── Lightning ──────────────────────────────────────────────────────────────

function Lightning(): React.JSX.Element {
  const ref = useRef<THREE.AmbientLight>(null);
  const next = useRef<number>(null);
  const flash = useRef(0);
  useFrame((_, dt) => {
    next.current = (next.current ?? 2 + Math.random() * 4) - dt;
    if (next.current <= 0) {
      flash.current = 1;
      next.current = 3 + Math.random() * 7;
    }
    flash.current = Math.max(0, flash.current - dt * 3.2);
    // Double-pulse flicker.
    const f = flash.current;
    const flicker = f > 0.55 ? f : f > 0.35 ? 0.15 : f * 1.4;
    if (ref.current) ref.current.intensity = flicker * 4.5;
  });
  return <ambientLight ref={ref} color="#dfe8ff" intensity={0} />;
}

// ── Seasonal foliage / ground tint ──────────────────────────────────────────

const ORIG = "__seasonOrigColor";

interface TintTargets {
  foliage: { color: THREE.Color; amt: number }[];
  ground: { color: THREE.Color; amt: number } | null;
}

function tintTargets(season: ResolvedSeason, snowy: boolean): TintTargets {
  const c = (h: string): THREE.Color => new THREE.Color(h);
  let foliage: TintTargets["foliage"];
  switch (season) {
    case "spring":
      foliage = [
        { color: c("#9fd86b"), amt: 0.55 },
        { color: c("#f5b3c8"), amt: 0.55 },
      ];
      break;
    case "summer":
      foliage = [{ color: c("#2f8f33"), amt: 0.35 }];
      break;
    case "autumn":
      foliage = [
        { color: c("#e07a26"), amt: 0.8 },
        { color: c("#c8402a"), amt: 0.75 },
        { color: c("#e3b324"), amt: 0.8 },
      ];
      break;
    case "winter":
      foliage = [{ color: c("#e9eef3"), amt: 0.7 }];
      break;
  }
  if (snowy && season !== "winter")
    foliage = foliage.map((f) => ({
      color: f.color.clone().lerp(c("#eef2f6"), 0.6),
      amt: Math.max(f.amt, 0.6),
    }));
  const ground =
    season === "winter"
      ? { color: c("#e8ecf1"), amt: 0.8 }
      : snowy
        ? { color: c("#e4e8ee"), amt: 0.6 }
        : season === "spring"
          ? { color: c("#a9c79a"), amt: 0.18 }
          : season === "autumn"
            ? { color: c("#c2ad8e"), amt: 0.2 }
            : null;
  return { foliage, ground };
}

function isFoliageColor(col: THREE.Color): boolean {
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  return hsl.h > 0.16 && hsl.h < 0.48 && hsl.s > 0.18 && hsl.l > 0.08;
}

function forEachStdMaterial(
  obj: THREE.Object3D,
  cb: (m: THREE.MeshStandardMaterial) => void,
): void {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial;
      if (sm && sm.color) cb(sm);
    }
  });
}

function hashIndex(s: string, n: number): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}

/**
 * Re-colours tree foliage (groups tagged `userData.seasonFoliage`) and the
 * ground disc (`userData.seasonGround`). Original colours are stashed on the
 * material so switching seasons never compounds. Trees stream in via
 * Suspense, so the pass re-runs periodically to catch late arrivals.
 */
function SeasonTint({
  season,
  snowy,
}: {
  season: ResolvedSeason;
  snowy: boolean;
}): null {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const targets = tintTargets(season, snowy);
    const apply = (): void => {
      const seen = new Set<string>();
      scene.traverse((o) => {
        const isFoliage = o.userData?.seasonFoliage;
        const isGround = o.userData?.seasonGround;
        if (!isFoliage && !isGround) return;
        forEachStdMaterial(o, (m) => {
          if (seen.has(m.uuid)) return;
          seen.add(m.uuid);
          if (!m.userData[ORIG]) m.userData[ORIG] = m.color.clone();
          const orig = m.userData[ORIG] as THREE.Color;
          if (isGround) {
            m.color.copy(orig);
            if (targets.ground)
              m.color.lerp(targets.ground.color, targets.ground.amt);
            return;
          }
          if (!isFoliageColor(orig)) return;
          const tgt =
            targets.foliage[hashIndex(m.uuid, targets.foliage.length)];
          m.color.copy(orig).lerp(tgt.color, tgt.amt);
        });
      });
    };
    apply();
    const id = window.setInterval(apply, 1500);
    return () => window.clearInterval(id);
  }, [scene, season, snowy]);
  return null;
}

// ── Public layer ────────────────────────────────────────────────────────────

export function WeatherEffects({
  settings,
  outdoors,
}: {
  settings: WeatherSettings;
  /** Particles only fall in the open city, not inside buildings. */
  outdoors: boolean;
}): React.JSX.Element {
  const season = resolveSeason(settings.season);
  const k = THREE.MathUtils.clamp(settings.intensity, 0, 1);
  const wind = THREE.MathUtils.clamp(settings.wind, 0, 1);
  const w = settings.weather;

  const rainCount =
    w === "rain"
      ? Math.round(1200 + k * 6000)
      : w === "storm"
        ? Math.round(3000 + k * 7000)
        : 0;
  const snowCount = w === "snow" ? Math.round(1000 + k * 5000) : 0;

  // Seasonal ambience: petals in spring, leaves in autumn, a few flakes in
  // winter — only when it isn't already raining/snowing.
  const calm = w === "sunny" || w === "cloudy" || w === "overcast";
  let seasonal: { kind: FlakeKind; count: number } | null = null;
  if (settings.seasonalParticles && calm) {
    if (season === "spring")
      seasonal = { kind: "petal", count: Math.round(150 + k * 650) };
    else if (season === "autumn")
      seasonal = { kind: "leaf", count: Math.round(150 + k * 650) };
    else if (season === "winter")
      seasonal = { kind: "snow", count: Math.round(250 + k * 900) };
  }

  return (
    <>
      <SeasonTint season={season} snowy={w === "snow"} />
      {w === "storm" && <Lightning />}
      {outdoors && rainCount > 0 && (
        <Rain
          key={`${w}-${rainCount}`}
          count={rainCount}
          wind={wind}
          heavy={w === "storm"}
        />
      )}
      {outdoors && snowCount > 0 && (
        <Flakes
          key={`snow-${snowCount}`}
          kind="snow"
          count={snowCount}
          wind={wind}
        />
      )}
      {outdoors && seasonal && (
        <Flakes
          key={`${seasonal.kind}-${seasonal.count}`}
          kind={seasonal.kind}
          count={seasonal.count}
          wind={wind}
        />
      )}
    </>
  );
}
