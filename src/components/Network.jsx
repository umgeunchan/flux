import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { AIRPORTS, PORTS } from "../data/network";
import { RADIUS, COLORS, SPEED, PER_ROUTE, toVec3, pointAt } from "../lib/routes";

function RouteLines({ routes, color, opacity }) {
  const geometry = useMemo(() => {
    const pos = [];
    for (const { track: tr } of routes)
      for (let i = 1; i < tr.points.length; i++) pos.push(...tr.points[i - 1].toArray(), ...tr.points[i].toArray());
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }, [routes]);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

// 노선마다 여러 대가 서로 다른 위치에서 출발해 계속 오간다. 한 번의 draw call(instancing)로 그린다.
function Vehicles({ routes, kind }) {
  const ref = useRef();
  const fleet = useMemo(() => routes.flatMap((r) =>
    Array.from({ length: PER_ROUTE[kind] }, (_, k) => ({ tr: r.track, offset: k / PER_ROUTE[kind] + Math.random() * 0.1, dir: k % 2 ? -1 : 1 }))), [routes, kind]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    fleet.forEach((v, i) => {
      let t = (v.offset + (clock.elapsedTime * SPEED[kind]) / v.tr.length) % 1;
      if (v.dir < 0) t = 1 - t;
      dummy.position.copy(pointAt(v.tr, t, p));
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[null, null, fleet.length]} frustumCulled={false}>
      <sphereGeometry args={[kind === "air" ? 0.011 : 0.014, 8, 8]} />
      <meshBasicMaterial color={kind === "air" ? "#e8fbff" : "#fff1d6"} />
    </instancedMesh>
  );
}

function Hub({ code, hub, kind, hovered, onHover }) {
  const position = useMemo(() => toVec3(hub.pos, RADIUS + 0.004), [hub]);
  const active = hovered === code;
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[active ? 0.028 : 0.018, 12, 12]} />
        <meshBasicMaterial color={COLORS[kind]} />
      </mesh>
      {/* 마우스로 잡기 쉽게 보이지 않는 큰 판정 구 */}
      <mesh visible={false}
        onPointerOver={(e) => { e.stopPropagation(); onHover(code); }}
        onPointerOut={() => onHover(null)}>
        <sphereGeometry args={[0.06, 8, 8]} />
      </mesh>
      {active && (
        <Html center distanceFactor={6} style={{ pointerEvents: "none" }}>
          <div className="hub-label" style={{ borderColor: COLORS[kind] }}>
            <b>{hub.name}</b> <span>{kind === "air" ? "공항" : "항만"} · {code}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

export default function Network({ routes, showAir, showSea, hovered, onHover }) {
  return (
    <group>
      {showAir && (
        <>
          <RouteLines routes={routes.air} color={COLORS.air} opacity={0.7} />
          <Vehicles routes={routes.air} kind="air" />
          {Object.entries(AIRPORTS).map(([code, hub]) => <Hub key={code} code={code} hub={hub} kind="air" hovered={hovered} onHover={onHover} />)}
        </>
      )}
      {showSea && (
        <>
          <RouteLines routes={routes.sea} color={COLORS.sea} opacity={0.9} />
          <Vehicles routes={routes.sea} kind="sea" />
          {Object.entries(PORTS).map(([code, hub]) => <Hub key={code} code={code} hub={hub} kind="sea" hovered={hovered} onHover={onHover} />)}
        </>
      )}
    </group>
  );
}
