import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://hicgroup.or.id',
  integrations: [
    react(),
    sitemap({
      changefreq: 'weekly',
      priority: 0.8,
      lastmod: new Date(),
      filter: (page) => !/\/(login|rapot|daily-plan)(\/|$)/.test(page),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/api/rapot': {
          target: process.env.RAPOT_DEV_API_TARGET || 'http://127.0.0.1:4100',
          changeOrigin: true,
        },
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@astrojs/react/client.js',
        'lucide-react',
        'jspdf',
        'jspdf-autotable',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  },
});
