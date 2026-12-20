import {defineConfig} from 'vite';
export default defineConfig({base:'./',server:{host:'127.0.0.1',proxy:{'/api/voice':{target:'http://127.0.0.1:5088'},'/api/tutor':{target:'http://127.0.0.1:5088'}}}});
