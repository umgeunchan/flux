// 위도·경도 → 3D 좌표 변환과 노선 경로 계산. 화면 컴포넌트와 분리해 둔 순수 계산 모듈.
import * as THREE from "three";
import { AIRPORTS, PORTS, AIR_ROUTES, SEA_ROUTES } from "../data/network";

export const RADIUS = 1.5;
export const COLORS = { air: "#38e1ff", sea: "#ffb547" };
export const SPEED = { air: 0.12, sea: 0.035 }; // 초당 이동 거리(지구 반지름 1.5 기준 단위)
export const PER_ROUTE = { air: 3, sea: 4 };

// three.js SphereGeometry가 지구 텍스처를 붙이는 규칙과 같은 변환
export function toVec3([lat, lon], r = RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

// 두 지점 사이 대권(최단 경로) 위의 점들. lift(t, 각도)만큼 표면에서 띄운다.
function arc(a, b, lift) {
  const ua = toVec3(a, 1), ub = toVec3(b, 1), angle = ua.angleTo(ub);
  const steps = Math.max(6, Math.ceil(angle * 48));
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = angle < 1e-6 ? ua.clone()
      : ua.clone().multiplyScalar(Math.sin((1 - t) * angle) / Math.sin(angle))
          .add(ub.clone().multiplyScalar(Math.sin(t * angle) / Math.sin(angle)));
    points.push(v.multiplyScalar(RADIUS + lift(t, angle)));
  }
  return points;
}

// 폴리라인과 누적 길이: 길이에 비례해 움직여야 긴 노선에서 더 오래 걸린다.
function track(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + points[i].distanceTo(points[i - 1]));
  return { points, cum, length: cum[cum.length - 1] };
}

export function pointAt(tr, t, out) {
  const d = t * tr.length;
  let i = 1;
  while (i < tr.cum.length - 1 && tr.cum[i] < d) i++;
  const seg = tr.cum[i] - tr.cum[i - 1] || 1;
  return out.copy(tr.points[i - 1]).lerp(tr.points[i], (d - tr.cum[i - 1]) / seg);
}

const posOf = (key) => (typeof key === "string" ? (AIRPORTS[key] || PORTS[key]).pos : key);

export function buildRoutes() {
  const air = AIR_ROUTES.map(([a, b]) => ({
    name: `${AIRPORTS[a].name} – ${AIRPORTS[b].name}`,
    track: track(arc(AIRPORTS[a].pos, AIRPORTS[b].pos, (t, ang) => Math.sin(Math.PI * t) * (0.03 + ang * 0.12))),
  }));
  const sea = SEA_ROUTES.map((r) => {
    const stops = r.path.map(posOf), points = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const seg = arc(stops[i], stops[i + 1], () => 0.004);
      if (i) seg.shift(); // 경유점 중복 제거
      points.push(...seg);
    }
    return { name: r.name, track: track(points) };
  });
  return { air, sea };
}

export const fleetSize = (routes) => ({ air: routes.air.length * PER_ROUTE.air, sea: routes.sea.length * PER_ROUTE.sea });
