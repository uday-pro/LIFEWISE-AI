import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const hasMobileIntro = fs.existsSync(
  path.resolve(__dirname, 'public/assets/intro-video-mobile.mp4')
);

function setVideoHeaders(req: { url?: string }, res: { setHeader: (k: string, v: string) => void }, next: () => void) {
  if (req.url && req.url.split('?')[0].endsWith('.mp4')) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', 'video/mp4');
  }
  next();
}

export default defineConfig({
  define: {
    __HAS_MOBILE_INTRO__: JSON.stringify(hasMobileIntro),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'lifewise-video-cache-headers',
      configureServer(server) {
        server.middlewares.use(setVideoHeaders);
      },
      configurePreviewServer(server) {
        server.middlewares.use(setVideoHeaders);
      },
    },
  ],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          motion: ['framer-motion'],
          three: ['three'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
