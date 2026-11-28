import { memo, useEffect, useRef } from "react";
import { Environment, Lightformer, Sky } from "@react-three/drei";
import type * as THREE from "three";
import type { WorldPalette } from "../core/palette";
import type { Atmosphere } from "../core/weather";

const DEFAULT_CENTER: [number, number] = [0, 0];

/**
 * Sky, fog and the full lighting rig. Memoised — nothing here depends on
 * per-frame or selection state, so it must never re-render with the parent.
 *
 * `atmosphere` (weather / season / time of day) scales the palette's lights
 * and swaps the sky + fog. `center` / `shadowHalfExtent` aim the key light's
 * shadow camera at the active location.
 */
export const SceneEnvironment = memo(function SceneEnvironment({
  palette,
  atmosphere,
  center = DEFAULT_CENTER,
  shadowHalfExtent = 36,
}: {
  palette: WorldPalette;
  atmosphere: Atmosphere;
  center?: [number, number];
  shadowHalfExtent?: number;
}): React.JSX.Element {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const [cx, cz] = center;
  const atm = atmosphere;
  const [sx, sy, sz] = atm.sunPosition;
  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target.position.set(cx, 0, cz);
    light.target.updateMatrixWorld();
  }, [cx, cz, shadowHalfExtent, sx, sy, sz]);
  const env = palette.envIntensity * atm.envScale;
  return (
    <>
      {atm.sky ? (
        <Sky
          distance={400}
          sunPosition={atm.sunPosition}
          turbidity={atm.turbidity}
          rayleigh={atm.rayleigh}
          mieCoefficient={atm.mieCoefficient}
        />
      ) : (
        <color attach="background" args={[atm.background]} />
      )}
      <fog attach="fog" args={[atm.fogColor, atm.fogNear, atm.fogFar]} />
      <Environment
        key={atm.envKey}
        frames={1}
        resolution={256}
        background={false}
      >
        <Lightformer
          form="rect"
          intensity={env}
          color={atm.keyColor}
          position={[0, 20, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[36, 36, 1]}
        />
        <Lightformer
          form="rect"
          intensity={env * 0.6}
          color={atm.hemiSky}
          position={[0, 8, 24]}
          rotation={[0, 0, 0]}
          scale={[36, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={env * 0.4}
          color="#ffffff"
          position={[-24, 9, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[36, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={env * 0.4}
          color="#ffffff"
          position={[24, 9, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[36, 14, 1]}
        />
      </Environment>
      <hemisphereLight
        args={[
          atm.hemiSky,
          atm.hemiGround,
          palette.hemiIntensity * atm.hemiScale,
        ]}
      />
      <ambientLight intensity={palette.ambient * atm.ambientScale} />
      <directionalLight
        key={`key-light-${cx}-${cz}-${shadowHalfExtent}`}
        ref={lightRef}
        position={[cx + sx, sy, cz + sz]}
        intensity={palette.directional * atm.lightScale}
        color={atm.keyColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-camera-left={-shadowHalfExtent}
        shadow-camera-right={shadowHalfExtent}
        shadow-camera-top={shadowHalfExtent}
        shadow-camera-bottom={-shadowHalfExtent}
      />
    </>
  );
});
