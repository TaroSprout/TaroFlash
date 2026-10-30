import { fileURLToPath, URL } from 'node:url'
import { resolve, dirname } from 'node:path'
import svgLoader from 'vite-svg-loader'
import dataUriPlugin from './src/plugins/vite-datauri.ts'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { defineConfig, coverageConfigDefaults } from 'vite-plus'
import { playwright } from './tests/browser-provider.ts'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import tailwindcss from '@tailwindcss/vite'

// Loom's studio plugin is linked from the developer's machine; CI and fresh clones run
// without it. Imported by a variable so the type check doesn't need it installed either.
const LOOM_STUDIO = '@loom/studio/vite'
const loomStudio = await import(LOOM_STUDIO).then(
  (studio) => studio.default,
  () => () => null
)

export default defineConfig({
  server: {
    watch: {
      ignored: [
        '**/tests/**',
        '**/coverage/**',
        '**/__screenshots__/**',
        '**/.vitest-attachments/**'
      ]
    }
  },
  fmt: {
    semi: false,
    tabWidth: 2,
    singleQuote: true,
    printWidth: 100,
    trailingComma: 'none',
    sortPackageJson: false,
    ignorePatterns: ['ios/**']
  },
  lint: {
    ignorePatterns: ['dist/**', 'supabase/**'],
    jsPlugins: [
      './scripts/lint-rules/code-shape.js',
      './scripts/lint-rules/comment-authoring.js',
      './scripts/lint-rules/compositor-only.js',
      './scripts/lint-rules/platform.js'
    ],
    options: {
      typeAware: true,
      typeCheck: false
    },
    overrides: [
      {
        files: ['src/**', 'scripts/**', 'supabase/**/*.ts'],
        rules: {
          'comment-authoring/no-template-comment': 'error',
          'comment-authoring/single-line-body-comment': 'error'
        }
      },
      {
        files: ['tests/**'],
        rules: {
          'comment-authoring/no-obligation-vocabulary': 'error'
        }
      },
      {
        // Where GSAP motion lives; scripts/supabase never animate anything.
        files: ['src/**'],
        rules: {
          'compositor-only/no-layout-tween': 'error'
        }
      },
      {
        files: ['src/**'],
        rules: {
          'platform/only-in-platform': 'error'
        }
      },
      {
        files: ['src/**'],
        rules: {
          'no-nested-ternary': 'error',
          'code-shape/blank-line-around-early-return': 'error'
        }
      }
    ],
    rules: {
      'no-console': 'warn',
      'no-floating-promises': 'off',
      'max-depth': ['error', 2]
    }
  },
  plugins: [
    loomStudio(),
    {
      name: 'html-title',
      transformIndexHtml: (html) =>
        html.replace('%VITE_APP_TITLE%', process.env.VITE_APP_TITLE ?? 'TaroFlash')
    },
    vue(),
    vueJsx(),
    svgLoader(),
    dataUriPlugin(),
    tailwindcss(),
    VueI18nPlugin({
      include: resolve(dirname(fileURLToPath(import.meta.url)), './src/locales/**'),
      strictMessage: false
    })
  ],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: { label: 'Unit', color: 'blue' },
          include: ['tests/unit/**/*.test.js'],
          environment: 'jsdom',
          setupFiles: ['./tests/setup.js']
        }
      },
      {
        extends: true,
        optimizeDeps: {
          exclude: ['vite-plus/test']
        },
        test: {
          name: { label: 'Integration', color: 'green' },
          include: ['tests/integration/**/*.test.js'],
          setupFiles: ['./tests/setup-browser.js'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }]
          }
        }
      },
      {
        extends: true,
        test: {
          name: { label: 'Contract', color: 'magenta' },
          include: ['tests/contract/**/*.test.js'],
          environment: 'node',
          setupFiles: ['./tests/contract/setup.js'],
          testTimeout: 15000,
          hookTimeout: 15000,
          retry: 1
        }
      }
    ],
    coverage: {
      enabled: true,
      include: ['src/**/*.{ts,vue}'],
      reporter: ['text', 'html', 'json', 'json-summary'],
      reportOnFailure: true,
      exclude: [
        '**/postcss.config.js',
        '**/App.vue',
        '**/main.ts',
        '**/supabase-client.ts',
        '**/router/**',
        '**/src/components/ui-kit/_index.ts',
        '**/src/utils/cover/index.ts',
        '**/types/**',
        '**/src/utils/logger.ts',
        '**/src/utils/uid.ts',
        // Static legal copy: a translation call per line, nothing a test could assert.
        '**/src/views/privacy-policy.vue',
        '**/src/views/terms-of-service.vue',
        ...coverageConfigDefaults.exclude
      ]
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@type': fileURLToPath(new URL('./types', import.meta.url)),
      '@tests': fileURLToPath(new URL('./tests', import.meta.url))
    }
  }
})
