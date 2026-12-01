#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve, join } from "node:path";

const DEFAULT_ROUTES = [
  "/", "/connexion", "/inscription", "/mot-de-passe-oublie",
  "/nouveau-mot-de-passe", "/catalogue", "/categories", "/comparer",
  "/blog", "/compte", "/compte/demandes", "/compte/devis",
  "/compte/profil", "/conditions-generales", "/contact",
  "/demande-de-devis", "/demande-de-devis/confirmation", "/faq",
  "/mentions-legales", "/panier", "/admin", "/admin/blog",
  "/admin/categories", "/admin/clients", "/admin/demandes",
  "/admin/devis", "/admin/eric", "/admin/faq", "/admin/locations",
  "/admin/medias", "/admin/messages", "/admin/navigation", "/admin/pages",
  "/admin/parametres", "/admin/produits", "/admin/produits/nouveau",
  "/admin/seo", "/admin/temoignages",
];

function readOption(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const baseUrl = (readOption("--base-url", process.env.SCREENSHOT_BASE_URL) || "http://localhost:3000").replace(/\/$/, "");
const outputDir = resolve(readOption("--output", process.env.SCREENSHOT_OUTPUT) || "artifacts/screenshots");
const extraRoutes = readOption("--routes", process.env.SCREENSHOT_ROUTES) || "";
const login = process.argv.includes("--login");
const defaultStorageState = "artifacts/auth/storage-state.json";
const storageState = readOption("--storage-state", process.env.SCREENSHOT_STORAGE_STATE)
  || (login ? defaultStorageState : undefined);
const routes = [...new Set([
  ...DEFAULT_ROUTES,
  ...extraRoutes.split(/[\s,]+/).filter(Boolean),
].map((route) => route.startsWith("/") ? route : `/${route}`))];

mkdirSync(outputDir, { recursive: true });

if (login) {
  const statePath = resolve(storageState);
  mkdirSync(resolve(statePath, ".."), { recursive: true });
  console.log("\\nUne fenêtre Chromium va s'ouvrir.");
  console.log("Connecte-toi avec le compte à utiliser pour les captures, puis ferme la fenêtre du navigateur.");

  const loginResult = spawnSync("npx", [
    "--yes", "playwright", "codegen",
    "--browser", "chromium",
    "--save-storage", statePath,
    `${baseUrl}/connexion`,
  ], { stdio: "inherit", shell: process.platform === "win32" });

  if (loginResult.status !== 0) {
    console.error("La phase de connexion a échoué ; aucune capture n'a été lancée.");
    process.exit(loginResult.status || 1);
  }
  console.log("Session enregistrée localement. Début des captures...");
}

console.log(`Captures de ${routes.length} routes depuis ${baseUrl}`);
console.log(`Dossier de sortie : ${outputDir}`);
if (storageState) console.log("Session authentifiée : fichier de stockage chargé");

let failures = 0;
for (const route of routes) {
  const url = `${baseUrl}${route}`;
  const filename = `${route === "/" ? "accueil" : route.slice(1).replace(/[^a-zA-Z0-9_-]+/g, "_")}.png`;
  const args = [
    "--yes", "playwright", "screenshot",
    "--browser", "chromium",
    "--full-page",
    "--wait-for-timeout", "700",
  ];
  if (storageState) args.push("--load-storage", resolve(storageState));
  args.push(url, join(outputDir, filename));

  process.stdout.write(`[capture] ${route} ... `);
  const result = spawnSync("npx", args, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status === 0) {
    console.log(`OK -> ${filename}`);
  } else {
    failures += 1;
    console.log("ÉCHEC");
  }
}

console.log(`\nTerminé : ${routes.length - failures}/${routes.length} captures réussies.`);
if (failures) process.exitCode = 1;

