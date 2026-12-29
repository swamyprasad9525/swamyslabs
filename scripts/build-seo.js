import { copyFileSync } from 'node:fs';
import { build } from 'vite';

await build({ ssr: { noExternal: ['react-helmet-async'] }, build: { copyPublicDir: false, ssr: 'src/entry-server.jsx', outDir: 'seo-dist', emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'entry-server.js' } } } });
copyFileSync('dist/index.html', 'seo-dist/template.html');
