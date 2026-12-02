import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { CameraState } from "./camera";
import type { ReactiveField } from "./reactive";
import { H, useTheme, W } from "./theme";

export type ShaderBgEffect = "aurora" | "iridescence" | "beams";

type ShaderProps = {
  effect: ShaderBgEffect;
  accent: string;
  camera?: CameraState;
  reactive: ReactiveField;
  intensity?: number;
};

const RW = 960;
const RH = 540;

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/** 公共 Simplex 2D 噪声与工具函数（GLSL ES 1.00 严格兼容）。 */
const COMMON_GLSL = `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec3 uRot;
uniform vec2 uPointer;
uniform float uSpeed;
uniform float uEnergy;
uniform vec2 uPulsePos;
uniform float uPulseProg;
uniform float uPulseStr;
uniform float uIntensity;
uniform vec3 uAccent;
uniform vec3 uViolet;
uniform vec3 uHot;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * snoise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}
`;

/** 1. Aurora（React Bits 流体极光 Shader） */
const AURORA_FRAG =
  COMMON_GLSL +
  `
void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // 摄像机位移驱动极光视差流动
  vec2 camShift = vec2(uCam.x * 0.00022, -uCam.y * 0.00018);
  float zDrift = uCam.z * 0.00012;

  // 虚拟指针轻柔牵引极光褶皱
  vec2 ptr = (uPointer - 0.5) * vec2(aspect, 1.0);
  float dPtr = length(p - ptr);
  vec2 bend = (p - ptr) * exp(-dPtr * 2.6) * (0.18 + uEnergy * 0.16);
  vec2 q = p + bend + camShift;

  // 双层极光帷幕
  float wave1 = fbm(vec2(q.x * 1.45 + uTime * 0.14 + zDrift, q.y * 0.85 - uTime * 0.08));
  float wave2 = fbm(vec2(q.x * 2.3 - uTime * 0.18, q.y * 1.3 + wave1 * 0.9 + uTime * 0.1));

  float curtain1 = exp(-pow((uv.y - (0.64 + wave1 * 0.24)) * 3.1, 2.0));
  float curtain2 = exp(-pow((uv.y - (0.42 + wave2 * 0.28)) * 2.6, 2.0));

  // 垂直极光丝缕纹理
  float rays = 0.65 + 0.35 * sin((q.x * 11.0 + wave1 * 5.0) - uTime * 0.9);
  float aurora1 = curtain1 * (0.6 + 0.4 * rays);
  float aurora2 = curtain2 * (0.55 + 0.45 * smoothstep(-0.3, 0.7, wave2));

  // 卡点冲击波：给极光注入一圈彩虹脉冲光带
  vec2 pPulse = (uPulsePos - 0.5) * vec2(aspect, 1.0);
  float distPulse = length(p - pPulse);
  float ring = exp(-pow((distPulse - uPulseProg * 1.15) * 7.5, 2.0)) * uPulseStr;

  vec3 col = vec3(0.0);
  vec3 coolCyan = mix(uAccent, vec3(0.22, 0.86, 1.0), 0.35);
  col += uViolet * aurora1 * (0.48 + uSpeed * 0.28);
  col += coolCyan * aurora2 * (0.44 + uEnergy * 0.24);
  col += uHot * (aurora1 * aurora2 * 0.55 + ring * 0.45);
  col += coolCyan * ring * 0.38;

  // 边缘柔和衰减，保证前景字幕与图表高对比度
  float vig = smoothstep(1.25, 0.25, length(p * vec2(0.85, 1.05)));
  col *= (0.38 + 0.34 * vig) * uIntensity;

  float alpha = clamp(max(col.r, max(col.g, col.b)) * 0.95, 0.0, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

/** 2. Iridescence（React Bits 液态虹彩暗丝绸 Shader） */
const IRIDESCENCE_FRAG =
  COMMON_GLSL +
  `
void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // 摄像机位移 + 旋转搅动液态表面
  vec2 flow = vec2(uCam.x * 0.00028, -uCam.y * 0.00028);
  vec2 ptr = (uPointer - 0.5) * vec2(aspect, 1.0);
  float dPtr = length(p - ptr);
  vec2 stir = (p - ptr) * exp(-dPtr * 3.0) * (0.28 + uSpeed * 0.25);

  // 卡点水波扰动
  vec2 pPulse = (uPulsePos - 0.5) * vec2(aspect, 1.0);
  float dPulse = length(p - pPulse);
  float ripple = sin((dPulse - uPulseProg * 1.1) * 24.0) * exp(-abs(dPulse - uPulseProg * 1.1) * 6.5) * uPulseStr;

  vec2 q = p * 1.65 + flow + stir + normalize(p - pPulse + 0.0001) * ripple * 0.12;
  float t = uTime * 0.35 + uCam.z * 0.00018;

  // 多重域翘曲（Domain Warping）制造液态金属虹彩褶皱
  vec2 w = q;
  float d = -t * 0.5;
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    a += cos(fi - d - a * w.x);
    d += sin(w.y * (1.2 + fi * 0.35) + a + t * 0.4);
    w = vec2(w.x * 0.92 - w.y * 0.38, w.x * 0.38 + w.y * 0.92) * 1.08;
  }

  float fold = 0.5 + 0.5 * sin(d * 1.15 + a * 0.75);
  float sheen = pow(clamp(0.5 + 0.5 * cos(a * 1.4 - d * 0.8), 0.0, 1.0), 2.4);

  vec3 col = mix(uViolet * 0.34, uAccent * 0.42, fold);
  col += uHot * sheen * (0.26 + uEnergy * 0.22);
  col += uAccent * abs(ripple) * 0.65;

  // 控制整体暗度，保持深空质感，不抢前景文字
  float vig = smoothstep(1.35, 0.2, length(p));
  col *= (0.38 + 0.42 * vig) * (0.85 + uSpeed * 0.35) * uIntensity;

  float alpha = clamp(length(col) * 1.05, 0.0, 0.82);
  gl_FragColor = vec4(col, alpha);
}
`;

/** 3. Beams（React Bits 3D 体积光束 / Lightfall Shader） */
const BEAMS_FRAG =
  COMMON_GLSL +
  `
void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // 光束倾角随摄像机偏航/滚转实时偏转
  float tilt = -0.34 + uRot.y * 0.012 + uRot.z * 0.018;
  float cs = cos(tilt);
  float sn = sin(tilt);
  vec2 rp = mat2(cs, -sn, sn, cs) * p;

  // 摄像机横移让镜头从光柱之间穿行
  float slide = rp.x * 4.2 + uCam.x * 0.00085 + uTime * 0.16;
  float verticalFade = smoothstep(-0.75, 0.65, rp.y) * smoothstep(0.95, 0.15, rp.y);

  // 主副多层体积光束
  float b1 = pow(0.5 + 0.5 * sin(slide * 2.4 + snoise(vec2(slide * 0.4, uTime * 0.15)) * 1.4), 4.0);
  float b2 = pow(0.5 + 0.5 * sin(slide * 4.8 - uTime * 0.35 + 1.7), 6.0);
  float dust = 0.65 + 0.35 * fbm(vec2(rp.x * 5.0 + uCam.x * 0.0006, rp.y * 3.5 - uTime * 0.22));

  // 虚拟指针扫过时点亮附近光柱
  vec2 ptr = (uPointer - 0.5) * vec2(aspect, 1.0);
  vec2 rPtr = mat2(cs, -sn, sn, cs) * ptr;
  float ptrBeam = exp(-pow((rp.x - rPtr.x) * 3.8, 2.0)) * 0.45;

  // 卡点脉冲：从上方/中心向下倾泻一道高光聚光
  vec2 pPulse = (uPulsePos - 0.5) * vec2(aspect, 1.0);
  vec2 rPulse = mat2(cs, -sn, sn, cs) * pPulse;
  float pulseBeam = exp(-pow((rp.x - rPulse.x) * (3.2 - uPulseProg * 1.4), 2.0)) * uPulseStr * 0.85;

  float beamField = (b1 * 0.62 + b2 * 0.42 + ptrBeam + pulseBeam) * verticalFade * dust;

  vec3 col = vec3(0.0);
  col += mix(uViolet, uAccent, 0.55 + 0.45 * sin(slide * 0.9)) * beamField * (0.72 + uSpeed * 0.35);
  col += uHot * b2 * verticalFade * (0.28 + uEnergy * 0.3);
  col += uAccent * pulseBeam * verticalFade * 0.5;

  // 顶部柔和光源晕染
  float topGlow = exp(-pow((uv.y - 1.02) * 2.6, 2.0)) * (0.22 + uEnergy * 0.15);
  col += mix(uViolet, uAccent, 0.5) * topGlow;

  col *= uIntensity;
  float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.2, 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

const FRAG_BY_EFFECT: Record<ShaderBgEffect, string> = {
  aurora: AURORA_FRAG,
  iridescence: IRIDESCENCE_FRAG,
  beams: BEAMS_FRAG,
};

function hexRgb01(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0.5, 0.7, 1.0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error("WebGL shader compile error:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

type GlState = {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  buf: WebGLBuffer;
  loc: Record<string, WebGLUniformLocation | null>;
};

const UNIFORM_NAMES = [
  "uTime",
  "uRes",
  "uCam",
  "uRot",
  "uPointer",
  "uSpeed",
  "uEnergy",
  "uPulsePos",
  "uPulseProg",
  "uPulseStr",
  "uIntensity",
  "uAccent",
  "uViolet",
  "uHot",
] as const;

export const SpaceShaderLayer: React.FC<ShaderProps> = ({ effect, accent, camera, reactive, intensity = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<GlState | null>(null);

  // 1. 按 effect 编译一次 WebGL Program 并缓存 uniform 位置
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_BY_EFFECT[effect]);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("WebGL program link error:", gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      return;
    }

    const buf = gl.createBuffer();
    if (!buf) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const loc: Record<string, WebGLUniformLocation | null> = {};
    for (const name of UNIFORM_NAMES) loc[name] = gl.getUniformLocation(prog, name);

    glRef.current = { gl, prog, buf, loc };

    return () => {
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      glRef.current = null;
    };
  }, [effect]);

  // 2. 每帧确定性更新 uniforms 并同步绘制
  useLayoutEffect(() => {
    const st = glRef.current;
    if (!st) return;
    const { gl, prog, loc } = st;

    gl.viewport(0, 0, RW, RH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);

    const lead = reactive.impulses.reduce((best, imp) => (!best || imp.strength > best.strength ? imp : best), reactive.impulses[0]);
    const acc = hexRgb01(accent);
    const vio = hexRgb01(t.accents.violet ?? "#9B6BFF");
    const hot = hexRgb01(t.hot);

    gl.uniform1f(loc.uTime, frame / 30);
    gl.uniform2f(loc.uRes, RW, RH);
    gl.uniform3f(loc.uCam, camera?.x ?? 0, camera?.y ?? 0, camera?.z ?? 0);
    gl.uniform3f(loc.uRot, camera?.rx ?? 0, camera?.ry ?? 0, camera?.rz ?? 0);
    gl.uniform2f(loc.uPointer, reactive.px / W, 1 - reactive.py / H);
    gl.uniform1f(loc.uSpeed, reactive.speed);
    gl.uniform1f(loc.uEnergy, reactive.energy);
    gl.uniform2f(loc.uPulsePos, lead ? lead.x / W : 0.5, lead ? 1 - lead.y / H : 0.5);
    gl.uniform1f(loc.uPulseProg, lead ? lead.progress : 1);
    gl.uniform1f(loc.uPulseStr, lead ? lead.strength : 0);
    gl.uniform1f(loc.uIntensity, intensity);
    gl.uniform3f(loc.uAccent, acc[0], acc[1], acc[2]);
    gl.uniform3f(loc.uViolet, vio[0], vio[1], vio[2]);
    gl.uniform3f(loc.uHot, hot[0], hot[1], hot[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [effect, accent, frame, camera, reactive, intensity, t.accents.violet, t.hot]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <canvas ref={canvasRef} width={RW} height={RH} style={{ width: W, height: H, display: "block" }} />
    </AbsoluteFill>
  );
};
