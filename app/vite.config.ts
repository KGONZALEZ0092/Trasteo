/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La versión 3.0 se publicará en vista previa en /Trasteo/v3/ mientras la app actual sigue en /Trasteo/.
export default defineConfig({
  base: process.env.TRASTEO_BASE ?? '/Trasteo/v3/',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
  },
});
