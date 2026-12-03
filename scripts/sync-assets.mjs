// Copies the single-source building graph (assets/building_graph.json) into
// frontend/src/data/ so Vite can import it as a normal module. Run this any
// time assets/building_graph.json changes. Keeps backend and frontend reading
// byte-identical nav graph data without restructuring Vite's module resolution.
import { copyFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, "assets", "building_graph.json");
const destDir = join(root, "frontend", "src", "data");
const dest = join(destDir, "building_graph.json");

mkdirSync(destDir, { recursive: true });
copyFileSync(src, dest);
console.log(`Synced ${src} -> ${dest}`);
