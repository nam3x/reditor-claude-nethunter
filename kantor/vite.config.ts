import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { kepalaApi } from './kepala-api';

// kepalaApi: kotak perintah ke Kepala Divisi (hanya saat `npm run dev`, lihat kepala-api.ts).
export default defineConfig({ plugins: [react(), kepalaApi()] });
