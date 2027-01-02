import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { cloudflare } from "@cloudflare/vite-plugin"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({
      config(config) {
        // Dev serves source modules; built and preview sites have real HTML for every route.
        if (command === 'serve' && !isPreview && config.assets) {
          config.assets.not_found_handling = 'single-page-application'
        }
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}))
