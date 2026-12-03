import { defineConfig } from 'vite';
import { nodeAnalyzeMiddleware } from './server/analyzeHandler.js';

/**
 * Monte l'API /api/analyze dans le serveur de développement et dans `vite preview`,
 * avec exactement le même code que les fonctions serverless déployées.
 */
function analyzeApiPlugin() {
  const mount = (server) => {
    server.middlewares.use('/api/analyze', (req, res) => {
      nodeAnalyzeMiddleware(req, res).catch(() => {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, code: 'INTERNAL', message: 'Erreur interne.' }));
      });
    });
  };
  return {
    name: 'website-destroyer-analyze-api',
    configureServer: mount,
    configurePreviewServer: mount,
  };
}

export default defineConfig({
  plugins: [analyzeApiPlugin()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600, // Phaser pèse ~1,2 Mo minifié
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
        },
      },
    },
  },
});
