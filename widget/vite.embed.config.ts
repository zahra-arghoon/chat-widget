import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the widget as one self-contained script for customer sites:
//   <script src=".../goftino-widget.js" async></script>
// Library mode inlines assets (the Vazirmatn font) so a single file is enough.
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'dist-embed',
    emptyOutDir: true,
    lib: {
      entry: 'src/main.tsx',
      name: 'GoftinoWidget',
      formats: ['iife'],
      fileName: () => 'goftino-widget.js',
    },
  },
});
