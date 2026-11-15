import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    base: './', // Important for Electron to find assets
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    server: {
        port: 5173,
        strictPort: true,
    },
    build: {
        sourcemap: false,
        cssCodeSplit: true,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (!id.includes('node_modules')) return;
                    if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
                    if (id.includes('@tiptap') || id.includes('prosemirror')) return 'vendor-editor';
                    if (id.includes('lucide-react')) return 'vendor-icons';
                    if (id.includes('date-fns')) return 'vendor-date';
                    return undefined;
                }
            }
        }
    }
})
