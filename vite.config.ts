import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1' },
  build: {
    target: 'es2022',
    rolldownOptions:
      mode === 'portable'
        ? {}
        : {
            output: {
              codeSplitting: {
                groups: [
                  { name: 'three-core', test: /three[\\/]build[\\/]three\.core/ },
                  { name: 'three-webgl', test: /three[\\/]build[\\/]three\.module/ },
                  { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
                ],
              },
            },
          },
  },
}))
