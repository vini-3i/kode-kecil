export /** GL falso: aceita qualquer chamada; só o suficiente para o three compilar e desenhar. */
function fakeGL() {
  class WebGL2RenderingContext {}
  const consts: Record<string, number> = { VERSION: 1, MAX_TEXTURE_SIZE: 2, ACTIVE_UNIFORMS: 3, ACTIVE_ATTRIBUTES: 4 };
  const ctx: any = new WebGL2RenderingContext();
  const proxy = new Proxy(ctx, {
    get(t, p: string) {
      if (p in t) return t[p];
      if (p === 'drawingBufferWidth') return 800;
      if (p === 'drawingBufferHeight') return 400;
      if (p === 'getParameter') return (n: number) => (n === 1 ? 'WebGL 2.0 (OpenGL ES 3.0)' : 16);
      if (p === 'getShaderPrecisionFormat') return () => ({ rangeMin: 127, rangeMax: 127, precision: 23 });
      if (p === 'getContextAttributes') return () => ({ alpha: false, depth: true, stencil: false, antialias: false, premultipliedAlpha: true });
      if (p === 'getExtension') return () => null;
      if (p === 'getProgramParameter' || p === 'getShaderParameter') return (_: any, n: number) => (n === 3 || n === 4 ? 0 : true);
      if (p === 'getProgramInfoLog' || p === 'getShaderInfoLog' || p === 'getShaderSource') return () => '';
      if (p === 'getError') return () => 0;
      if (p === 'checkFramebufferStatus') return () => 36053;
      if (p === 'getUniformLocation') return () => ({});
      if (p === 'getSupportedExtensions') return () => [];
      if (/^[A-Z_0-9]+$/.test(p)) return consts[p] ?? 100;
      if (typeof p === 'string') return () => ({});
    },
  });
  return proxy;
}

