import { defineConfig } from 'vitest/config';

// Certains tests explorent des cartes entières : trop long pour les 5 s par défaut sur les machines de GitHub.
export default defineConfig({ test: { testTimeout: 60_000 } });
