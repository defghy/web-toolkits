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
    alias: {
      vue: resolve(__dirname, 'node_modules/vue/dist/vue.esm-bundler.js'),
      '@': resolve(__dirname, 'src'),
    },
  },
})
