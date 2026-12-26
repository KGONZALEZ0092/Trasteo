/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La versión 3.0 se publicará en vista previa en /Trasteo/v3/ mientras la app actual sigue en /Trasteo/.
export default defineConfig({
  base: process.env.TRASTEO_BASE ?? '/Trasteo/v3/',
  plugins: [react()],
  // iPads y iPhones antiguos (Safari 12+): el código se traduce a una versión de JavaScript que entienden.
  build: { target: ['es2018', 'safari12', 'chrome70', 'firefox68'], cssTarget: ['safari12', 'chrome70'] },
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
  },
});
