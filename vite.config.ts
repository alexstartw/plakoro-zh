import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // 相對路徑：部署在 GitHub Pages 的子路徑（/<repo>/）也能正常載入
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: { include: ['src/domain/**'], exclude: ['src/**/*.test.ts'] },
  },
});
