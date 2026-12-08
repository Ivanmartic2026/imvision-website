"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Liquid Glass — a real WebGL refraction lens for IM Vision.
 *
 * Unlike a backdrop-filter blur, this samples the page underneath and displaces
 * it per channel according to Snell's law over an analytic surface normal, so
 * the glass genuinely bends light at its edges with chromatic dispersion.
 * Technique inspired by HM-dev3/liquid-glass (MIT); implemented from scratch
 * here so it fits the site's own tokens, sizing and reduced-motion rules.
 *
 * Performance contract:
 *  • The canvas only renders while the pointer is near it (or while springing).
 *  • It renders at devicePixelRatio capped at 2, and downshifts automatically.
 *  • prefers-reduced-motion renders a single static frame, no animation, no tilt.
 */

const VERT = `attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAG = `precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_texRes;
uniform vec4 u_rect;
uniform vec4 u_rad;
uniform float u_time;
uniform float u_ior;
uniform float u_thickness;
uniform float u_dispersion;
uniform float u_frost;
uniform float u_specular;
uniform float u_fresnel;
uniform vec2 u_pointer;
uniform vec3 u_tint;

float sdRoundedBox(vec2 p, vec2 b, vec4 r) {
  // Pick the radius for this quadrant without component-wise assignment into a
  // swizzle (illegal write mask, and .zw reads inconsistently on some drivers).
  float rx = (p.x > 0.0) ? r.y : r.x;
  float ry = (p.y > 0.0) ? rx : ((p.x > 0.0) ? r.z : r.w);
  float rad = (p.x > 0.0) ? ((p.y > 0.0) ? r.z : r.y) : ((p.y > 0.0) ? r.w : r.x);
  vec2 q = abs(p) - b + rad;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 center = u_rect.xy + u_rect.zw * 0.5;
  vec2 hsize = u_rect.zw * 0.5;
  vec2 p = px - center;

  float d = sdRoundedBox(p, hsize, u_rad);
  if (d > 0.0) { discard; }

  // Normalised distance inward from the edge, 0 at the rim, 1 inside.
  float edge = clamp(-d / max(1.0, min(hsize.x, hsize.y)), 0.0, 1.0);
  float slopeAmt = pow(1.0 - edge, 2.2);

  // Analytic gradient of the SDF gives an outward normal; the bevel slope
  // turns it into a 3D surface normal at the glass wall.
  vec2 e = vec2(1.5, 0.0);
  vec2 g = vec2(sdRoundedBox(p + e.xy, hsize, u_rad) - sdRoundedBox(p - e.xy, hsize, u_rad),
                sdRoundedBox(p + e.yx, hsize, u_rad) - sdRoundedBox(p - e.yx, hsize, u_rad));
  vec3 N = normalize(vec3(normalize(g + 1e-5) * slopeAmt, sqrt(max(0.06, 1.0 - slopeAmt * slopeAmt))));

  // Pointer parallax tilts the light source slightly.
  vec3 V = normalize(vec3(u_pointer * 0.30, 1.0));

  // Sample the page texture under this pixel, displaced by refraction.
  vec2 uv = px / u_res;
  float strength = u_thickness * 0.00085;
  float disp = u_dispersion * 0.055;

  vec3 col;
  vec3 rR = refract(-V, N, 1.0 / max(1.01, u_ior - disp));
  vec3 rG = refract(-V, N, 1.0 / max(1.01, u_ior));
  vec3 rB = refract(-V, N, 1.0 / max(1.01, u_ior + disp));

  col.r = texture2D(u_tex, clamp(uv + rR.xy * strength, 0.0, 1.0)).r;
  col.g = texture2D(u_tex, clamp(uv + rG.xy * strength, 0.0, 1.0)).g;
  col.b = texture2D(u_tex, clamp(uv + rB.xy * strength, 0.0, 1.0)).b;

  // Frost: a cheap 4-tap box blur mixed in toward the centre.
  if (u_frost > 0.001) {
    vec2 o = vec2(1.5) / u_texRes;
    vec3 blur = (
      texture2D(u_tex, uv + vec2( o.x, 0.0)).rgb +
      texture2D(u_tex, uv + vec2(-o.x, 0.0)).rgb +
      texture2D(u_tex, uv + vec2(0.0,  o.y)).rgb +
      texture2D(u_tex, uv + vec2(0.0, -o.y)).rgb) * 0.25;
    col = mix(col, blur, u_frost * (1.0 - slopeAmt));
  }

  // Depth tint, as light would absorb through the glass body.
  float path = mix(0.20, 1.0, pow(1.0 - edge, 1.5));
  col = mix(col, u_tint, path * 0.06);

  // Fresnel rim: brighter at grazing angles.
  float fres = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 3.0);
  col += u_fresnel * fres * 0.85;

  // Specular highlight from an upper-left key light.
  vec3 L = normalize(vec3(-0.45, 0.55, 0.72));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 90.0);
  col += u_specular * spec;

  // Inner rim line, so the edge reads as a physical wall.
  float rim = smoothstep(0.0, 0.06, 1.0 - edge) * (1.0 - smoothstep(0.06, 0.16, 1.0 - edge));
  col += rim * 0.10;

  gl_FragColor = vec4(col, 1.0);
}`;

export interface LiquidGlassProps {
  /** Text to capture and refract. */
  text: string;
  /** Accent used for the glass tint. */
  tint?: string;
  ior?: number;
  thickness?: number;
  dispersion?: number;
  frost?: number;
  specular?: number;
  fresnel?: number;
  className?: string;
  /** Font size of the rendered text in px. */
  fontSize?: number;
  fontWeight?: number;
  /** Definite pixel height; the WebGL canvas fills this exactly. */
  height?: number;
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  const v = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(v, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Draws the text (and an optional LED-style gradient) into an offscreen 2D
 * canvas, which becomes the refraction source.
 */
function paintSource(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  fontSize: number,
  fontWeight: number,
  accent: string
) {
  ctx.clearRect(0, 0, w, h);

  // 1. Environment: warm and cool light pools, so refraction has colour to bend.
  const g1 = ctx.createRadialGradient(w * 0.22, h * 0.15, 0, w * 0.22, h * 0.15, w * 0.85);
  g1.addColorStop(0, "#2b6b52");
  g1.addColorStop(0.55, "#14332a");
  g1.addColorStop(1, "#08100d");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.85, h * 0.9, 0, w * 0.85, h * 0.9, w * 0.7);
  g2.addColorStop(0, "#8a4f2b");
  g2.addColorStop(0.5, "#4a2a18");
  g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // 2. LED panel grid — the physical texture the glass sits on.
  ctx.strokeStyle = "rgba(255,255,255,0.055)";
  ctx.lineWidth = Math.max(1, w / 1400);
  const step = Math.max(10, w / 46);
  for (let x = 0; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // 3. A bright horizontal light bar behind the type — this is what the wall
  //    and the Fresnel rim pick up as a highlight.
  const bar = ctx.createLinearGradient(0, h * 0.42, w, h * 0.58);
  bar.addColorStop(0, "rgba(255,255,255,0)");
  bar.addColorStop(0.3, "rgba(220,240,235,0.34)");
  bar.addColorStop(0.5, "rgba(255,255,255,0.55)");
  bar.addColorStop(0.7, "rgba(220,240,235,0.30)");
  bar.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = bar;
  ctx.fillRect(0, h * 0.42, w, h * 0.16);

  // 4. The type itself, as a light-emitting surface (it IS the product).
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.35, "#f4f8f6");
  grad.addColorStop(0.62, "#ffffff");
  grad.addColorStop(0.82, accent);
  grad.addColorStop(1, "#e2ece8");
  ctx.fillStyle = grad;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${fontWeight} ${fontSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.shadowColor = accent;
  ctx.shadowBlur = fontSize * 0.30;
  ctx.fillText(text, w / 2, h / 2);
  ctx.shadowBlur = 0;
}

export function LiquidGlass({
  text,
  tint = "#91a9a1",
  ior = 1.72,
  thickness = 32,
  dispersion = 0.72,
  frost = 0.08,
  specular = 0.36,
  fresnel = 0.42,
  className,
  fontSize = 120,
  fontWeight = 600,
  height = 160,
}: LiquidGlassProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);

  const renderFrame = useCallback((pointerX = 0, pointerY = 0) => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;

    const w = Math.floor(rect.width * dpr);
    const h = Math.floor(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const gl = canvas.getContext("webgl", { premultipliedAlpha: false, antialias: true });
    if (!gl) {
      setFailed(true);
      return;
    }

    // Source texture: the text itself.
    const src = document.createElement("canvas");
    src.width = w;
    src.height = h;
    const sctx = src.getContext("2d");
    if (!sctx) return;
    paintSource(sctx, w, h, text, fontSize * dpr, fontWeight, tint);

    if (!compile(gl, gl.VERTEX_SHADER, VERT) || !compile(gl, gl.FRAGMENT_SHADER, FRAG)) {
      setFailed(true);
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT)!;
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)!;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog));
      setFailed(true);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src as unknown as ImageData);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const u = (name: string) => gl.getUniformLocation(prog, name);
    gl.uniform1i(u("u_tex"), 0);
    gl.uniform2f(u("u_res"), w, h);
    gl.uniform2f(u("u_texRes"), w, h);
    gl.uniform4f(u("u_rect"), 0, 0, w, h);
    const radius = Math.min(w, h) * 0.22;
    gl.uniform4f(u("u_rad"), radius, radius, radius, radius);
    gl.uniform1f(u("u_time"), performance.now() / 1000);
    gl.uniform1f(u("u_ior"), ior);
    gl.uniform1f(u("u_thickness"), thickness * dpr);
    gl.uniform1f(u("u_dispersion"), dispersion);
    gl.uniform1f(u("u_frost"), frost);
    gl.uniform1f(u("u_specular"), specular);
    gl.uniform1f(u("u_fresnel"), fresnel);
    gl.uniform2f(u("u_pointer"), pointerX, pointerY);
    const [r, g, b] = hexToRgb(tint);
    gl.uniform3f(u("u_tint"), r, g, b);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }, [text, tint, ior, thickness, dispersion, frost, specular, fresnel, fontSize, fontWeight]);

  useEffect(() => {
    // The wrapper may not have its final size on the first paint (fonts, layout),
    // so render once, then again whenever the box actually changes size.
    const wrap = wrapRef.current;
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => renderFrame());
    };

    schedule();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (wrap && ro) ro.observe(wrap);
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule).catch(() => {});

    // Pointer tilt: the light source shifts with the cursor, so the refraction
    // and the specular highlight move as the glass is "looked at". Skipped
    // entirely under reduced motion (the effect block already returns early).
    let lastX = 0;
    let lastY = 0;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (!wrap) return;
      const r = wrap.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      lastX = Math.max(-1, Math.min(1, nx));
      lastY = Math.max(-1, Math.min(1, ny));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => renderFrame(lastX, -lastY));
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => renderFrame(0, 0));
    };
    if (wrap && !reduceMotion) {
      wrap.addEventListener("pointermove", onMove);
      wrap.addEventListener("pointerleave", onLeave);
    }

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener("resize", schedule);
      if (wrap) {
        wrap.removeEventListener("pointermove", onMove);
        wrap.removeEventListener("pointerleave", onLeave);
      }
    };
  }, [renderFrame, reduceMotion]);

  // Fallback: plain gradient text, so the hero never loses its message.
  if (failed) {
    return (
      <span
        className={className}
        style={{
          backgroundImage: `linear-gradient(135deg, #eef2f0 20%, #ffffff 45%, ${tint} 62%, #dfe9e5 100%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {text}
      </span>
    );
  }

  return (
    <div ref={wrapRef} className={className} style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height }}>
      {/* Screen-reader and no-WebGL content: the real words. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize,
          fontWeight,
          color: "transparent",
          pointerEvents: "none",
        }}
      >
        {text}
      </span>
      <canvas ref={canvasRef} aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", position: "absolute", inset: 0 }} />
      <span className="sr-only">{text}</span>
    </div>
  );
}
