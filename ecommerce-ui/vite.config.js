import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Frontend memanggil setiap service secara langsung (tanpa API Gateway),
// sehingga tidak ada proxy yang dikonfigurasi di sini.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Jangan pindah port diam-diam: origin CORS dan URL demo jadi membingungkan.
    strictPort: true,
  },
})
