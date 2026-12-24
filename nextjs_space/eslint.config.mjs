// Flat ESLint config for `yarn lint` (`eslint .`). Next.js 16 removed `next lint`,
// so this file is the lint entry point; eslint-config-next 16 ships flat configs.
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  globalIgnores(['.next/**', '.build/**', 'node_modules/**', 'out/**', 'build/**', 'next-env.d.ts']),
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      'react/no-unescaped-entities': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
      // Fetch-on-mount, mount gates (useMounted) and localStorage reads are
      // intentionally done inside effects for SSR safety; the React Compiler
      // heuristic flags every one of them. Keep visible as warnings, not errors.
      'react-hooks/set-state-in-effect': 'warn',
      // The platform-required appllm-lib script tag in the root layout must load synchronously.
      '@next/next/no-sync-scripts': 'off',
    },
  },
  {
    files: ['next.config.js', 'tailwind.config.ts'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]);
