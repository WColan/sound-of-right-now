import { configDefaults, defineConfig } from 'vitest/config';

// SNOW's tests in ride/ and Sugarloaf's in sugarloaf/ use Node's own test runner: run `npm test` in those folders.
export default defineConfig({ test: { exclude: [...configDefaults.exclude, 'ride/**', 'sugarloaf/**'] } });
