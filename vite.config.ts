import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained dist/index.html (shareable as a single file), plus public/
// (manifest, icons, service worker) for the installable GitHub Pages build.
export default defineConfig({
  base: './',
  define: { __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
  plugins: [viteSingleFile()],
});
