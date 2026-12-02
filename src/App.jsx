import React, { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import Globe from "./components/Globe";
import Network from "./components/Network";
import { buildRoutes, fleetSize, COLORS } from "./lib/routes";
import { AIRPORTS, PORTS } from "./data/network";

// 지구와 노선을 한 그룹으로 묶어 같이 돌린다. 허브에 마우스를 올리면 읽기 쉽게 멈춘다.
function Spinner({ paused, children }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current && !paused) ref.current.rotation.y += delta * 0.05;
  });
  return <group ref={ref}>{children}</group>;
}

function App() {
  const routes = useMemo(() => buildRoutes(), []);
  const fleet = useMemo(() => fleetSize(routes), [routes]);
  const [showAir, setShowAir] = useState(true);
  const [showSea, setShowSea] = useState(true);
  const [hovered, setHovered] = useState(null);

  const moving = (showAir ? fleet.air : 0) + (showSea ? fleet.sea : 0);
  const routeCount = (showAir ? routes.air.length : 0) + (showSea ? routes.sea.length : 0);
  const hubCount = (showAir ? Object.keys(AIRPORTS).length : 0) + (showSea ? Object.keys(PORTS).length : 0);

  return (
    <div className="app">
      <aside className="hud">
        <div>
          <h1>FLUX</h1>
          <p>세계 주요 공항·항만을 잇는 항공·해상 물류 흐름</p>
        </div>
        <div className="stats">
          <div className="stat"><b>{moving}</b><span>이동 중</span></div>
          <div className="stat"><b>{routeCount}</b><span>노선</span></div>
          <div className="stat"><b>{hubCount}</b><span>허브</span></div>
          <div className="stat"><b>{showAir && showSea ? "2" : showAir || showSea ? "1" : "0"}</b><span>운송 수단</span></div>
        </div>
        <div className="toggles">
          <label className="toggle">
            <input type="checkbox" checked={showAir} onChange={(e) => setShowAir(e.target.checked)} />
            <i style={{ background: COLORS.air }} /> 항공 ({routes.air.length}개 노선)
          </label>
          <label className="toggle">
            <input type="checkbox" checked={showSea} onChange={(e) => setShowSea(e.target.checked)} />
            <i style={{ background: COLORS.sea }} /> 해상 ({routes.sea.length}개 항로)
          </label>
        </div>
      </aside>

      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.2, 4.6], fov: 45 }}>
        <color attach="background" args={["#000"]} />
        <Stars radius={60} depth={30} count={3000} factor={3} fade />
        <Suspense fallback={null}>
          <Spinner paused={hovered !== null}>
            <Globe />
            <Network routes={routes} showAir={showAir} showSea={showSea} hovered={hovered} onHover={setHovered} />
          </Spinner>
        </Suspense>
        <OrbitControls enablePan={false} minDistance={2} maxDistance={8} />
      </Canvas>

      <div className="hint">드래그로 회전 · 휠로 확대 · 점에 마우스를 올리면 공항·항만 이름</div>
    </div>
  );
}

export default App;
