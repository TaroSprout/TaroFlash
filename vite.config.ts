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
import { lintBaselineOverrides } from './scripts/guards/lint-baseline.ts'
import {
  rootRestrictedImports,
  sessionDomainRestrictedImports,
  sessionMachineRestrictedImports,
  sharedRestrictedImports,
  sharedRewardsRestrictedImports,
  sharedRewardsRootRestrictedImports,
  screenRestrictedImports,
  syncRestrictedImports,
  testRestrictedImports
} from './scripts/lint-config/restricted-imports.ts'

export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        game: fileURLToPath(new URL('./game.html', import.meta.url))
      }
    }
  },
  optimizeDeps: {
    exclude: ['@sqlite.org/sqlite-wasm']
  },
  worker: {
    format: 'es'
  },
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
    ignorePatterns: ['ios/**', 'src/sync/sql/**']
  },
  lint: {
    ignorePatterns: ['dist/**', 'supabase/*', '!supabase/functions'],
    jsPlugins: [
      './scripts/lint-rules/chokepoint.js',
      './scripts/lint-rules/code-shape.js',
      './scripts/lint-rules/comment-authoring.js',
      './scripts/lint-rules/compositor-only.js',
      './scripts/lint-rules/layers.js',
      './scripts/lint-rules/modules.js',
      './scripts/lint-rules/platform.js',
      './scripts/lint-rules/test-hygiene.js',
      './scripts/lint-rules/utils.js',
      './scripts/lint-rules/watchers.js'
    ],
    options: {
      typeAware: true,
      typeCheck: false
    },
    overrides: [
      {
        files: ['src/**', 'scripts/**', 'supabase/**/*.ts', 'shared/**'],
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
        files: ['tests/**'],
        rules: {
          'test-hygiene/testing-pinia': 'error',
          'test-hygiene/no-fixed-wait': 'error',
          'test-hygiene/no-vm-read': 'error',
          'test-hygiene/assertion-required': 'error'
        }
      },
      {
        files: ['tests/{e2e,integration,browser}/**'],
        rules: {
          'test-hygiene/no-raw-selector': 'error'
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
          'chokepoint/only-in-measurers': 'error',
          'layers/one-way': 'error'
        }
      },
      {
        files: ['src/**', 'shared/**'],
        rules: {
          'chokepoint/no-testid-selector': 'error'
        }
      },
      {
        files: ['src/**', 'shared/**', 'supabase/functions/**'],
        rules: {
          'no-nested-ternary': 'error',
          'code-shape/blank-line-around-early-return': 'error',
          'code-shape/no-nested-call-argument': 'error'
        }
      },
      {
        files: ['src/**', 'shared/**'],
        rules: {
          'code-shape/vue-script-order': 'error'
        }
      },
      {
        files: ['src/**'],
        rules: {
          'modules/public-entry': 'error'
        }
      },
      {
        files: ['src/**'],
        rules: {
          'watchers/no-watch': 'error',
          'watchers/no-watch-to-assign': 'error',
          'watchers/no-watch-to-emit': 'error',
          'watchers/no-watch-clear-error': 'error',
          'watchers/no-watch-transition': 'error'
        }
      },
      {
        files: ['src/utils/**', 'shared/**'],
        rules: {
          'utils/no-reactive-state': 'error'
        }
      },
      {
        files: ['shared/**'],
        rules: {
          'no-restricted-imports': ['error', sharedRestrictedImports]
        }
      },
      {
        files: ['shared/rewards/**'],
        rules: {
          'no-restricted-imports': ['error', sharedRewardsRestrictedImports]
        }
      },
      {
        files: ['shared/rewards/*.ts'],
        rules: {
          'no-restricted-imports': ['error', sharedRewardsRootRestrictedImports]
        }
      },
      {
        files: [
          'src/views/**',
          'src/components/**',
          'src/stores/**',
          'src/api/**',
          'src/modals/**'
        ],
        rules: {
          'no-restricted-imports': ['error', screenRestrictedImports]
        }
      },
      {
        files: [
          'src/composables/study-session/**',
          'src/game/session/round/**',
          'src/game/session/run/**'
        ],
        rules: {
          'no-restricted-imports': ['error', sessionDomainRestrictedImports]
        }
      },
      {
        files: ['src/views/study-session/machine/**', 'src/game/session/machine/**'],
        rules: {
          'no-restricted-imports': ['error', sessionMachineRestrictedImports]
        }
      },
      {
        files: ['src/sync/**'],
        rules: {
          'no-restricted-imports': ['error', syncRestrictedImports]
        }
      },
      {
        files: ['src/**', 'scripts/**', 'shared/**'],
        rules: {
          'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
          'max-lines-per-function': [
            'error',
            { max: 60, skipBlankLines: true, skipComments: true }
          ],
          'max-params': ['error', { max: 3 }],
          complexity: ['error', { max: 10 }],
          'no-nested-ternary': 'error',
          'no-magic-numbers': [
            'error',
            {
              ignore: [-1, 0, 1, 2],
              ignoreArrayIndexes: true,
              ignoreDefaultValues: true,
              ignoreClassFieldInitialValues: true,
              ignoreEnums: true,
              ignoreNumericLiteralTypes: true,
              ignoreReadonlyClassProperties: true,
              ignoreTypeIndexes: true
            }
          ],
          'code-shape/no-boolean-params': 'error',
          'modules/max-exports': 'error'
        }
      },
      {
        files: ['tests/**', 'supabase/functions/**/*.test.ts', '**/*.test-d.ts'],
        rules: {
          'no-restricted-imports': ['error', testRestrictedImports]
        }
      },
      ...lintBaselineOverrides()
    ],
    rules: {
      'no-console': 'warn',
      'no-restricted-imports': ['error', rootRestrictedImports],
      'no-floating-promises': 'off',
      'max-depth': ['error', 2],
      'no-duplicate-imports': 'error'
    }
  },
  plugins: [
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
          setupFiles: ['./tests/setup.js', './tests/setup-mocks.js']
        }
      },
      {
        extends: true,
        optimizeDeps: {
          exclude: ['vite-plus/test']
        },
        test: {
          name: { label: 'Browser', color: 'green' },
          include: ['tests/browser/**/*.test.js'],
          setupFiles: [
            './tests/setup-browser.js',
            './tests/setup-overlay.js',
            './tests/setup-mocks.js'
          ],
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
          name: { label: 'Integration', color: 'cyan' },
          include: ['tests/integration/**/*.test.js'],
          environment: 'jsdom',
          setupFiles: [
            './tests/setup.js',
            './tests/setup-overlay.js',
            './tests/setup-mocks.js',
            './tests/setup-motion-mock.js'
          ]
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
      enabled: false,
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
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '@tests': fileURLToPath(new URL('./tests', import.meta.url))
    }
  }
})
