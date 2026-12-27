// La página nueva, construida al lado de la de hoy: sale a bot/paginas/nueva/ y no toca bot/paginas/inicio/.
// ⚠️ NUNCA la misma carpeta que `vite.config.js`: `emptyOutDir` borraría la página de hoy.
// `npm run build:nueva` (en web/). Lo construido se commitea: el ciclo no construye.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// 🚦 qué rutas ya abre la página nueva (`nueva/listas.json`): las de `src/nueva/rutas.json` cuya página existe, y los
// alias de los links viejos. La lee `web/montar.py` para el primer script de la página, que decide qué app baja.
// Y la lista de pedazos (`trozos.json`), como la de hoy.
function listas() {
  return {
    name: 'listas-nueva',
    generateBundle(_, bundle) {
      const T = JSON.parse(fs.readFileSync(path.join(AQUI, 'src/nueva/rutas.json'), 'utf8'));
      const hay = (n) => fs.existsSync(path.join(AQUI, 'src/nueva/paginas', n + '.jsx'));
      const lista = Object.keys(T.paginas).filter((seg) => hay(T.paginas[seg]));
      this.emitFile({ type: 'asset', fileName: 'listas.json', source: JSON.stringify({ listas: lista, alias: T.alias }) });
      const p = Object.values(bundle).filter((c) => c.type === 'chunk' && !c.isEntry).map((c) => c.fileName).sort();
      this.emitFile({ type: 'asset', fileName: 'trozos.json', source: JSON.stringify(p) });
    },
  };
}

export default defineConfig({
  plugins: [react(), listas()],
  base: '/nueva/',
  build: {
    outDir: '../bot/paginas/nueva',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    target: 'es2019',
    rollupOptions: {
      input: 'src/nueva/main.jsx',
      output: {
        // nombre fijo, sin caché larga; los pedazos, con su huella (ver src/version.js)
        entryFileNames: 'nueva.js',
        chunkFileNames: 'nueva-[name]-[hash].js',
        assetFileNames: (a) => ((a.name || '').endsWith('.css') ? 'nueva.css' : 'f/[name][extname]'),
      },
    },
  },
});
