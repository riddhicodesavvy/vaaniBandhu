import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['tests/**/*.vitest.ts'],fileParallelism:false,testTimeout:30000,hookTimeout:60000,setupFiles:process.env.VB_RELEASE_RESEED_PER_FILE==='true'?['tests/helpers/release-setup.ts']:[]}});
