import { getFonts, getManifest } from '@bedframe/core'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { build, defineConfig, type Plugin } from 'vite'
import bedframeConfig from './src/_config/bedframe.config'

const { manifest, pages } = bedframeConfig.extension
const {
  style: { fonts },
  tests,
} = bedframeConfig.development.template.config

// Plugin to build page-interceptor as a separate bundle
function pageInterceptorPlugin(mode: string): Plugin {
  const srcPath = resolve(__dirname, 'src/scripts/page-interceptor/index.ts')
  const outDir = resolve(__dirname, 'dist', mode, 'scripts/page-interceptor')

  async function buildInterceptor() {
    await build({
      configFile: false,
      resolve: {
        alias: {
          '@': resolve(__dirname, './src'),
        },
      },
      build: {
        lib: {
          entry: srcPath,
          formats: ['iife'],
          name: 'pageInterceptor',
          fileName: () => 'index.js',
        },
        outDir,
        emptyOutDir: true,
        minify: false,
        sourcemap: false,
        rollupOptions: {
          output: {
            inlineDynamicImports: true,
          },
        },
      },
      logLevel: 'warn',
    })
  }

  return {
    name: 'page-interceptor-plugin',
    async writeBundle() {
      // Build after main build writes its bundle
      await buildInterceptor()
    },
    configureServer(server) {
      // Build initially on server start
      buildInterceptor()
      // Watch for changes in page-interceptor files during dev
      server.watcher.add(resolve(__dirname, 'src/scripts/page-interceptor/**/*'))
      server.watcher.on('change', async (path) => {
        if (path.includes('page-interceptor')) {
          console.log('[page-interceptor] Rebuilding...')
          await buildInterceptor()
          console.log('[page-interceptor] Done')
        }
      })
    },
  }
}

export default defineConfig(({ command, mode }) => {
  return {
    root: resolve(__dirname, './src'),
    resolve: {
      alias: {
        '@': resolve(__dirname, './src'),
      },
    },
    plugins: [
      getManifest({ command, mode }, manifest, {
        browser: mode,
      }),
      getFonts(fonts!),
      react(),
      tailwindcss(),
      pageInterceptorPlugin(mode),
    ],
    build: {
      outDir: resolve(__dirname, 'dist', mode),
      emptyOutDir: true,
      rollupOptions: {
        input: pages,
      },
    },
    test: tests,
    server: {
      cors: {
        origin: [/chrome-extension:\/\//],
      },
    },
  }
})
