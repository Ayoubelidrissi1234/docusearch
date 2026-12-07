import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // l'adresse du backend peut être changée avec la variable API_URL
    proxy: { "/api": process.env.API_URL || "http://127.0.0.1:8000" },
  },
});
