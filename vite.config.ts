import crypto from "crypto";
import fs from "fs";
import path from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import pkg from "./package.json";

function pwaServiceWorkerPlugin(): Plugin {
  let emittedAssets: string[] = [];

  return {
    name: "kineticlog-pwa-sw",
    generateBundle(_options, bundle) {
      emittedAssets = Object.keys(bundle)
        .filter((name) => name.startsWith("assets/") && !name.endsWith(".map"))
        .sort();
    },
    closeBundle() {
      const swPath = path.resolve(__dirname, "dist/sw.js");
      if (!fs.existsSync(swPath)) return;
      const raw = fs.readFileSync(swPath, "utf8");
      const hash = crypto
        .createHash("sha256")
        .update(`${pkg.version}:${emittedAssets.join(",")}:${raw}`)
        .digest("hex")
        .slice(0, 8);
      const extraEntries = emittedAssets.map((file) => JSON.stringify(`./${file}`)).join(",\n  ");
      const content = raw
        .replace("__SW_VERSION__", () => `${pkg.version}-${hash}`)
        .replace("/*__PRECACHE_EXTRA__*/", () => extraEntries);
      fs.writeFileSync(swPath, content, "utf8");
    },
  };
}

function computeVersionCode(version: string): number {
  const base = version.split("-")[0] ?? "0.0.0";
  const [maj = 0, min = 0, pat = 0] = base.split(".").map((n) => Number.parseInt(n, 10) || 0);
  return maj * 10000 + min * 100 + pat;
}

export default defineConfig({
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_VERSION_CODE__: computeVersionCode(pkg.version),
    __NATIVE_VERSION__: Number((pkg as { kineticNativeVersion?: number }).kineticNativeVersion ?? 1),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), pwaServiceWorkerPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/react-router-dom/") ||
            id.includes("/react-router/")
          ) {
            return "react-vendor";
          }
          if (
            id.includes("/@radix-ui/") ||
            id.includes("/lucide-react/") ||
            id.includes("/zod/")
          ) {
            return "ui-vendor";
          }
        },
      },
    },
  },
});
