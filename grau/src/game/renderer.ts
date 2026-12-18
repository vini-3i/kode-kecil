import * as THREE from 'three';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

/** Cria um WebGLRenderer do three em cima do contexto do expo-gl. */
/** Texto com a GPU do aparelho (vai para o diagnóstico). */
export function gpuInfo(gl: ExpoWebGLRenderingContext): string {
  try {
    return `${gl.getParameter(gl.VERSION)} | ${gl.getParameter(gl.RENDERER)} | ${(gl as any).supportsWebGL2 ? 'gl2' : 'gl1'}`;
  } catch (e) {
    return 'gpu?';
  }
}

export function createRenderer(gl: ExpoWebGLRenderingContext) {
  const g = globalThis as any;
  // O three decide WebGL2 por `instanceof WebGL2RenderingContext`; o expo-gl é WebGL2.
  if (typeof g.WebGL2RenderingContext === 'undefined') {
    g.WebGL2RenderingContext = (gl as any).constructor ?? function () {};
  }
  const w = gl.drawingBufferWidth;
  const h = gl.drawingBufferHeight;
  const canvas = {
    width: w,
    height: h,
    style: {},
    clientWidth: w,
    clientHeight: h,
    addEventListener() {},
    removeEventListener() {},
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl as any, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x86bdf0, 1);
  return { renderer, width: w, height: h };
}
