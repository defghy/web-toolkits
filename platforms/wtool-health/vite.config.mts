import { resolve } from 'path'
import vue from '@vitejs/plugin-vue'
import { IonicResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    Components({
      resolvers: [IonicResolver()],
      dts: 'src/tmp/components.d.ts',
    }),
  ],

  resolve: {
    extensions: ['.js', '.ts', '.vue', '.json'],
    alias: [
      { find: 'vue', replacement: resolve(__dirname, 'node_modules/vue/dist/vue.esm-bundler.js') },
      { find: '@', replacement: resolve(__dirname, 'src') },
      // The bundled browser build includes the Buffer implementation Git needs in a WebView.
      { find: /^isomorphic-git$/, replacement: resolve(__dirname, 'node_modules/isomorphic-git/index.umd.min.js') },
    ],
  },
})
