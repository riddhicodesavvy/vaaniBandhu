import {defineConfig} from 'vitest/config';
// Hosted database journeys contain many sequential transactions; keep their
// bounded test deadline separate from the API's unchanged request deadline.
export default defineConfig({test:{include:['tests/**/*.vitest.ts'],exclude:['tests/voice.vitest.ts','tests/multilingual.vitest.ts','tests/audio-revision.vitest.ts','tests/enrollment.vitest.ts'],setupFiles:['scripts/audit/no-paid-providers.ts'],fileParallelism:false,testTimeout:180000,hookTimeout:90000,reporters:['default','json'],outputFile:{json:'artifacts/data-audit/regression-results.json'}}});
