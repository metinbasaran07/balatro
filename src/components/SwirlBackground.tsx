import React, { useEffect, useRef } from 'react';

interface SwirlBackgroundProps {
  mode: 'title' | 'play' | 'boss' | 'shop';
  crtEnabled: boolean;
}

interface SwirlPalette {
  c1: [number, number, number];
  c2: [number, number, number];
  c3: [number, number, number];
  contrast: number;
  spinAmount: number;
  speed: number;
}

function getPaletteForMode(mode: SwirlBackgroundProps['mode']): SwirlPalette {
  if (mode === 'boss') {
    return {
      c1: [0.76, 0.16, 0.24],
      c2: [0.31, 0.12, 0.44],
      c3: [0.08, 0.06, 0.12],
      contrast: 3.4,
      spinAmount: 0.34,
      speed: 0.85,
    };
  }
  if (mode === 'shop') {
    return {
      c1: [0.22, 0.50, 0.54],
      c2: [0.56, 0.20, 0.28],
      c3: [0.08, 0.12, 0.16],
      contrast: 3.0,
      spinAmount: 0.25,
      speed: 0.55,
    };
  }
  if (mode === 'title') {
    return {
      c1: [0.996, 0.373, 0.333],
      c2: [0.0, 0.616, 1.0],
      c3: [0.09, 0.13, 0.16],
      contrast: 3.5,
      spinAmount: 0.3,
      speed: 0.72,
    };
  }
  // Classic Balatro Poker Table Emerald Green & Deep Teal Vortex
  return {
    c1: [0.18, 0.56, 0.39],
    c2: [0.10, 0.36, 0.33],
    c3: [0.06, 0.15, 0.14],
    contrast: 3.1,
    spinAmount: 0.24,
    speed: 0.52,
  };
}

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Authentic Balatro-style iterative domain-warped vortex shader
const FRAG_SRC = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_spin;
uniform float u_contrast;
uniform float u_spin_amount;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

void main() {
  float pixelSize = max(1.0, min(u_res.x, u_res.y) / 260.0);
  vec2 uv = (floor(gl_FragCoord.xy / pixelSize) * pixelSize - 0.5 * u_res.xy) / length(u_res.xy);
  float uvLen = length(uv);

  float speed = (u_spin * 0.2) + 302.2;
  float angle = atan(uv.y, uv.x) + speed - 20.0 * (u_spin_amount * uvLen + (1.0 - u_spin_amount));
  vec2 mid = (u_res.xy / length(u_res.xy)) * 0.5;
  uv = vec2(uvLen * cos(angle) + mid.x, uvLen * sin(angle) + mid.y) - mid;

  uv *= 30.0;
  speed = u_time * 1.45;
  vec2 uv2 = vec2(uv.x + uv.y);

  for (int i = 0; i < 5; i++) {
    uv2 += sin(max(uv.x, uv.y)) + uv;
    uv += 0.5 * vec2(
      cos(5.1123314 + 0.353 * uv2.y + speed * 0.131121),
      sin(uv2.x - 0.113 * speed)
    );
    uv -= 1.0 * cos(uv.x + uv.y) - 1.0 * sin(uv.x * 0.711 - uv.y);
  }

  float contrastMod = 0.25 * u_contrast + 0.5 * u_spin_amount + 1.2;
  float paintRes = clamp(length(uv) * 0.035 * contrastMod, 0.0, 2.0);
  float c1p = max(0.0, 1.0 - contrastMod * abs(1.0 - paintRes));
  float c2p = max(0.0, 1.0 - contrastMod * abs(paintRes));
  float c3p = 1.0 - min(1.0, c1p + c2p);

  float ligth = (0.3 / u_contrast) + max(0.0, (paintRes - 0.95) * 0.12);
  vec3 col = (0.3 / u_contrast) * u_c1 + (1.0 - 0.3 / u_contrast) * (u_c1 * c1p + u_c2 * c2p + u_c3 * c3p) + ligth;

  float vig = smoothstep(1.05, 0.22, uvLen * 1.15);
  col *= mix(0.62, 1.04, vig);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export const SwirlBackground: React.FC<SwirlBackgroundProps> = ({ mode, crtEnabled }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });

    if (gl) {
      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };

      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram();
      if (vs && fs && prog) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const posLoc = gl.getAttribLocation(prog, 'a_pos');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const uRes = gl.getUniformLocation(prog, 'u_res');
          const uTime = gl.getUniformLocation(prog, 'u_time');
          const uSpin = gl.getUniformLocation(prog, 'u_spin');
          const uContrast = gl.getUniformLocation(prog, 'u_contrast');
          const uSpinAmount = gl.getUniformLocation(prog, 'u_spin_amount');
          const uC1 = gl.getUniformLocation(prog, 'u_c1');
          const uC2 = gl.getUniformLocation(prog, 'u_c2');
          const uC3 = gl.getUniformLocation(prog, 'u_c3');

          let cur = getPaletteForMode(modeRef.current);
          let curTime = 0;
          let curSpin = 0;
          let lastTs = performance.now();
          let animId = 0;

          const resize = () => {
            const dpr = Math.min(1.5, window.devicePixelRatio || 1);
            const w = Math.max(320, Math.floor(window.innerWidth * dpr));
            const h = Math.max(200, Math.floor(window.innerHeight * dpr));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
              gl.viewport(0, 0, w, h);
            }
          };

          resize();
          window.addEventListener('resize', resize);

          const render = (now: number) => {
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;
            const target = getPaletteForMode(modeRef.current);
            const lerp = Math.min(1, dt * 3.5);
            cur = {
              c1: [
                cur.c1[0] + (target.c1[0] - cur.c1[0]) * lerp,
                cur.c1[1] + (target.c1[1] - cur.c1[1]) * lerp,
                cur.c1[2] + (target.c1[2] - cur.c1[2]) * lerp,
              ],
              c2: [
                cur.c2[0] + (target.c2[0] - cur.c2[0]) * lerp,
                cur.c2[1] + (target.c2[1] - cur.c2[1]) * lerp,
                cur.c2[2] + (target.c2[2] - cur.c2[2]) * lerp,
              ],
              c3: [
                cur.c3[0] + (target.c3[0] - cur.c3[0]) * lerp,
                cur.c3[1] + (target.c3[1] - cur.c3[1]) * lerp,
                cur.c3[2] + (target.c3[2] - cur.c3[2]) * lerp,
              ],
              contrast: cur.contrast + (target.contrast - cur.contrast) * lerp,
              spinAmount: cur.spinAmount + (target.spinAmount - cur.spinAmount) * lerp,
              speed: cur.speed + (target.speed - cur.speed) * lerp,
            };

            curTime += dt * cur.speed;
            curSpin += dt * cur.speed * 0.45;

            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, curTime);
            gl.uniform1f(uSpin, curSpin);
            gl.uniform1f(uContrast, cur.contrast);
            gl.uniform1f(uSpinAmount, cur.spinAmount);
            gl.uniform3f(uC1, cur.c1[0], cur.c1[1], cur.c1[2]);
            gl.uniform3f(uC2, cur.c2[0], cur.c2[1], cur.c2[2]);
            gl.uniform3f(uC3, cur.c3[0], cur.c3[1], cur.c3[2]);

            gl.drawArrays(gl.TRIANGLES, 0, 6);
            animId = requestAnimationFrame(render);
          };

          animId = requestAnimationFrame(render);
          return () => {
            cancelAnimationFrame(animId);
            window.removeEventListener('resize', resize);
            gl.deleteProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.deleteBuffer(buf);
          };
        }
      }
    }

    // Fallback 2D canvas if WebGL is unavailable
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let animId = 0;
    let time = 0;
    const w = 192;
    const h = 108;
    canvas.width = w;
    canvas.height = h;
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;

    const render2d = () => {
      const p = getPaletteForMode(modeRef.current);
      time += 0.016 * p.speed;
      let idx = 0;
      for (let y = 0; y < h; y++) {
        const ny = (y / h - 0.5) * 2.0;
        for (let x = 0; x < w; x++) {
          const nx = (x / w - 0.5) * 2.0 * (w / h);
          const dist = Math.sqrt(nx * nx + ny * ny);
          const angle = Math.atan2(ny, nx) + (dist * 2.2 - time * 0.42);
          let ux = Math.cos(angle) * dist;
          let uy = Math.sin(angle) * dist;
          let uvx = ux;
          let uvy = uy;
          for (let i = 0; i < 3; i++) {
            uvx += (Math.cos(uvy * 2.1 + time * 0.4) + Math.sin(ux * 1.7 - time * 0.3)) * 0.48;
            uvy += (Math.sin(uvx * 2.1 - time * 0.35) - Math.cos(uy * 1.7 + time * 0.25)) * 0.48;
            ux = uvx * 0.72;
            uy = uvy * 0.72;
          }
          const rawVal = Math.sin(uvx * 1.35 + uvy * 1.25 + dist * 1.4);
          const paint = Math.max(0, Math.min(2, (rawVal * 0.5 + 0.5) * p.contrast * 0.65));
          const c1p = Math.max(0, Math.min(1, paint - 1.0));
          const c2p = Math.max(0, Math.min(1, paint));
          const c3p = 1.0 - c2p;
          const vig = Math.max(0.45, Math.min(1.05, 1.12 - dist * 0.34));
          data[idx++] = Math.min(255, ((p.c1[0] * c1p + p.c2[0] * (c2p - c1p) + p.c3[0] * c3p) * 255 * vig) | 0);
          data[idx++] = Math.min(255, ((p.c1[1] * c1p + p.c2[1] * (c2p - c1p) + p.c3[1] * c3p) * 255 * vig) | 0);
          data[idx++] = Math.min(255, ((p.c1[2] * c1p + p.c2[2] * (c2p - c1p) + p.c3[2] * c3p) * 255 * vig) | 0);
          data[idx++] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      animId = requestAnimationFrame(render2d);
    };
    animId = requestAnimationFrame(render2d);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#10181f]">
      <canvas ref={canvasRef} className="w-full h-full object-cover" />
      {crtEnabled && (
        <>
          <div className="absolute inset-0 crt-scanlines opacity-65" />
          <div className="absolute inset-0 crt-vignette" />
        </>
      )}
    </div>
  );
};
