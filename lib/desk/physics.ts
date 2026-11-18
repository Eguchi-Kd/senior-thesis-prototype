// 机の上の書類・スタンプの「重さと慣性」（物理演算風）。React に依存しない純粋な関数だけを置く。
// 離した瞬間の速さで滑り、摩擦で減速して止まる。机の端では軽く跳ね返る。つかんでいる間は速さに応じて少し傾く。
// 重い物ほど：投げても速く滑らない（速さを質量で割る）、早く止まる（摩擦が大きい）、傾きにくい。

export interface Material {
  /** 重さ（1＝紙1枚） */
  mass: number;
  /** 摩擦（1秒あたりの減速の強さ。大きいほど早く止まる） */
  friction: number;
}

/** 書類ごとの重さ。数値はここ以外に書かない */
export const MATERIALS: Record<string, Material> = {
  paper: { mass: 1, friction: 5.5 },
  slip: { mass: 1, friction: 5.5 },
  sticky: { mass: 0.7, friction: 4.5 },
  rulebook: { mass: 2.6, friction: 9 },
  phone: { mass: 2.2, friction: 8 },
  stamp: { mass: 4, friction: 12 },
};

/** 机の端での跳ね返り（0＝止まる、1＝そのまま跳ね返る） */
export const RESTITUTION = 0.3;
/** これより遅くなったら止める（px/秒） */
export const REST_SPEED = 12;
/** 離したときの最高速（px/秒、紙1枚あたり） */
export const MAX_THROW_SPEED = 2200;
/** つかんでいる間の最大の傾き（度） */
export const MAX_TILT_DEG = 6;
/** 離した速さを測る区間（ms） */
export const VELOCITY_WINDOW_MS = 80;

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Sample {
  x: number;
  y: number;
  t: number;
}

export function materialOf(kind: string): Material {
  return MATERIALS[kind] ?? MATERIALS.paper;
}

/** 直近 VELOCITY_WINDOW_MS のポインタの動きから、離した瞬間の速さ（px/秒）を出す。重いほど遅くなる */
export function releaseVelocity(samples: Sample[], m: Material): { vx: number; vy: number } {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (let i = samples.length - 1; i >= 0; i--) {
    first = samples[i];
    if (last.t - samples[i].t >= VELOCITY_WINDOW_MS) break;
  }
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  let vx = (last.x - first.x) / dt / Math.sqrt(m.mass);
  let vy = (last.y - first.y) / dt / Math.sqrt(m.mass);
  const max = MAX_THROW_SPEED / m.mass;
  const sp = Math.hypot(vx, vy);
  if (sp > max) {
    vx = (vx / sp) * max;
    vy = (vy / sp) * max;
  }
  return { vx, vy };
}

/** 1フレーム進める（dt 秒）。摩擦で減速し、机の端では跳ね返って中に収まる */
export function step(b: Body, dt: number, m: Material, bounds: Bounds): Body {
  const decay = Math.exp(-m.friction * dt);
  let vx = b.vx * decay;
  let vy = b.vy * decay;
  let x = b.x + vx * dt;
  let y = b.y + vy * dt;
  if (x < bounds.minX) {
    x = bounds.minX;
    vx = Math.abs(vx) * RESTITUTION;
  } else if (x > bounds.maxX) {
    x = bounds.maxX;
    vx = -Math.abs(vx) * RESTITUTION;
  }
  if (y < bounds.minY) {
    y = bounds.minY;
    vy = Math.abs(vy) * RESTITUTION;
  } else if (y > bounds.maxY) {
    y = bounds.maxY;
    vy = -Math.abs(vy) * RESTITUTION;
  }
  return { x, y, vx, vy };
}

export function isResting(b: Body): boolean {
  return Math.hypot(b.vx, b.vy) < REST_SPEED;
}

/** 横向きの速さに応じた傾き（度）。重いほど傾かない */
export function tiltFor(vx: number, m: Material): number {
  const deg = vx / (90 * m.mass);
  return Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, deg));
}

/** スタンプを押した衝撃：近い書類ほど強く、少しだけ跳ねさせる速さ（px/秒） */
export function impulseFrom(cx: number, cy: number, b: { x: number; y: number }, m: Material, strength = 180): { vx: number; vy: number } {
  const dx = b.x - cx;
  const dy = b.y - cy;
  const d = Math.max(40, Math.hypot(dx, dy));
  const k = (strength / m.mass) * Math.min(1, 160 / d);
  return { vx: (dx / d) * k, vy: (dy / d) * k };
}
