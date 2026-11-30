import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

// Paths the API server owns. In development they are passed to it, so the
// app and the API share one origin, as they do behind the container's nginx.
const API_PATHS = ['/api', '/progress', '/chat'];

// This file is .mjs and package.json has no "type": "module" on purpose.
// With it, Vite 8 gives a default import of a CommonJS package (the MUI icons)
// the whole module object, not the component, and the app fails to render.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.DEV_API_SERVER || 'http://localhost:4000';
  return {
    plugins: [
      react(),
      // The OpenAPI import (@apidevtools/swagger-parser) is written for Node:
      // it needs Buffer, process, util and path in the browser.
      nodePolyfills({ include: ['buffer', 'process', 'util', 'path'], globals: { Buffer: true, global: false, process: true } }),
    ],
    // REACT_APP_ is kept so existing build settings still work.
    envPrefix: ['VITE_', 'REACT_APP_'],
    server: {
      port: 3000,
      proxy: Object.fromEntries(API_PATHS.map((path) => [path, { target, ws: true }])),
    },
    build: {
      outDir: 'build',
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
    },
  };
});
