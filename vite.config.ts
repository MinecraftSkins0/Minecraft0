import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function adminRewritePlugin(): Plugin {
  const rewrite = (req: {url?: string}, _res: unknown, next: () => void) => {
    if (req.url === '/admin' || req.url === '/admin/') {
      req.url = '/admin.html';
    }
    next();
  };

  return {
    name: 'admin-route-rewrite',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

function copyStaticDirectories(): Plugin {
  return {
    name: 'copy-static-site-assets',
    apply: 'build',
    closeBundle(error?: Error) {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      for (const folder of ['data', 'assets', 'admin']) {
        const src = path.resolve(__dirname, folder);
        const dest = path.resolve(distDir, folder);
        if (fs.existsSync(distDir) && fs.existsSync(src)) {
          fs.cpSync(src, dest, {recursive: true, force: true});
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [adminRewritePlugin(), copyStaticDirectories()],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          admin: path.resolve(__dirname, 'admin.html'),
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
