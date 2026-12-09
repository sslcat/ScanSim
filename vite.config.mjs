import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
 plugins:[vue()],
 build:{rollupOptions:{input:{scanner:'index.html',layout:'examples/layout/index.html'}}},
 server:{proxy:{'/api':'http://localhost:3001'}}
})