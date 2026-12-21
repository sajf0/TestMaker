import { defineConfig } from 'vite';

export default defineConfig({
  // MathJax's font glyph files (loaded on demand) register themselves on the
  // font's class, so the font must not be pre-bundled into a second copy.
  optimizeDeps: { exclude: ['@mathjax/src', '@mathjax/mathjax-termes-font'] },
});
