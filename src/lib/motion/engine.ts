export type Easing = "linear" | "ease-in" | "ease-out" | "ease-in-out" | "hold";

export type MotionTransform = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
};

export type MotionKeyframe = MotionTransform & {
  time: number;
  easing?: Easing;
};

export type MotionLayerKind = "text" | "rect" | "circle" | "image" | "video" | "audio";

export type MotionLayer = MotionTransform & {
  id: string;
  name: string;
  kind: MotionLayerKind;
  text?: string;
  color: string;
  start: number;
  duration: number;
  imageUrl?: string;
  mediaUrl?: string;
  width?: number;
  height?: number;
  fontSize?: number;
  blur?: number;
  blendMode?: GlobalCompositeOperation;
  keys: MotionKeyframe[];
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function applyEasing(value: number, easing: Easing = "linear"): number {
  const t = clamp(value, 0, 1);
  switch (easing) {
    case "ease-in": return t * t;
    case "ease-out": return 1 - (1 - t) * (1 - t);
    case "ease-in-out": return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case "hold": return 0;
    default: return t;
  }
}

/** Deterministic transform evaluation. Keyframe timestamps are project seconds. */
export function evaluateTransform(
  base: MotionTransform,
  keyframes: readonly MotionKeyframe[],
  time: number,
): MotionTransform {
  if (keyframes.length === 0) return { ...base };
  const keys = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= keys[0].time) return pick(keys[0]);
  const last = keys[keys.length - 1];
  if (time >= last.time) return pick(last);

  let left = keys[0];
  let right = last;
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (time >= keys[i].time && time <= keys[i + 1].time) {
      left = keys[i];
      right = keys[i + 1];
      break;
    }
  }

  const span = right.time - left.time;
  if (span <= 0) return pick(right);
  const progress = applyEasing((time - left.time) / span, left.easing);
  return {
    x: mix(left.x, right.x, progress),
    y: mix(left.y, right.y, progress),
    scale: mix(left.scale, right.scale, progress),
    rotation: mixAngle(left.rotation, right.rotation, progress),
    opacity: clamp(mix(left.opacity, right.opacity, progress), 0, 1),
  };
}

function pick(key: MotionKeyframe): MotionTransform {
  return {
    x: key.x,
    y: key.y,
    scale: key.scale,
    rotation: key.rotation,
    opacity: clamp(key.opacity, 0, 1),
  };
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixAngle(a: number, b: number, t: number): number {
  const delta = ((b - a + 540) % 360) - 180;
  return a + delta * t;
}

export function validateProject(value: unknown): value is {
  format: "NEXORA-MOTION";
  version: number;
  projectName: string;
  duration: number;
  fps: number;
  width: number;
  height: number;
  layers: MotionLayer[];
} {
  if (!value || typeof value !== "object") return false;
  const project = value as Record<string, unknown>;
  if (project.format !== "NEXORA-MOTION" || !Array.isArray(project.layers)) return false;
  if (typeof project.duration !== "number" || !Number.isFinite(project.duration) || project.duration < 1 || project.duration > 600) return false;
  if (typeof project.fps !== "number" || ![24, 25, 30, 50, 60].includes(project.fps)) return false;
  if (typeof project.width !== "number" || typeof project.height !== "number") return false;
  if (project.layers.length > 200) return false;

  return project.layers.every((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const layer = raw as Record<string, unknown>;
    if (typeof layer.id !== "string" || typeof layer.name !== "string") return false;
    if (!["text", "rect", "circle", "image", "video", "audio"].includes(String(layer.kind))) return false;
    if (!Array.isArray(layer.keys)) return false;
    if (typeof layer.start !== "number" || typeof layer.duration !== "number" || layer.duration <= 0) return false;
    for (const field of ["width", "height", "fontSize", "blur"]) {
      if (layer[field] !== undefined && (typeof layer[field] !== "number" || !Number.isFinite(layer[field] as number))) return false;
    }
    if (layer.blendMode !== undefined && typeof layer.blendMode !== "string") return false;
    return layer.keys.every((key) => {
      if (!key || typeof key !== "object") return false;
      const frame = key as Record<string, unknown>;
      return ["time", "x", "y", "scale", "rotation", "opacity"].every((field) =>
        typeof frame[field] === "number" && Number.isFinite(frame[field] as number)
      );
    });
  });
}
