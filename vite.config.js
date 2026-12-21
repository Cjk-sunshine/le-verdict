import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relative : le site fonctionne à la racine d'un domaine ou dans un sous-dossier (GitHub Pages)
export default defineConfig({ plugins: [react()], base: './', build: { target: 'es2019' } });
