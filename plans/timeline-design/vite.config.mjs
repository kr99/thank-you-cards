import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// v2/motion-phases.js is a classic UMD script (script tag + CJS tests): wrap it as ESM for vite only.
const umdAsEsm = { name: 'umd-as-esm', transform: (code, id) => id.endsWith('v2/motion-phases.js') ? `const module = { exports: {} };
${code}
export default module.exports;` : null };

export default defineConfig({
  base: process.env.VITE_BASE || '/thank-you-cards/',
  plugins: [umdAsEsm, react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { environment: 'happy-dom', include: ['*.test.jsx'], setupFiles: ['./vitest.setup.js'] },
});
