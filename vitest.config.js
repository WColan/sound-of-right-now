import { configDefaults, defineConfig } from 'vitest/config';

// SNOW's tests in ride/ use Node's own test runner: run `npm test` in ride/ for those.
export default defineConfig({ test: { exclude: [...configDefaults.exclude, 'ride/**'] } });
