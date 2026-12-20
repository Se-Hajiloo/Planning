import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5000,
    // while developing, the website talks to the Planning server (npm run dev starts both)
    proxy: { "/api": process.env.API_URL || "http://localhost:3001" },
  },
});
