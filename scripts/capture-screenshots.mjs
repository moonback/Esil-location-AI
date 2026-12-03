#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { join, relative, resolve } from "node:path";
import { chromium } from "playwright";

const ROUTE_GROUPS = {
  public: [
    "/",
    "/catalogue",
    "/categories",
    "/comparer",
    "/blog",
    "/assistant",
    "/faq",
    "/contact",
    "/demande-de-devis",
    "/demande-de-devis/confirmation",
    "/panier",
    "/conditions-generales",
    "/mentions-legales",
  ],
  auth: [
    "/connexion",
    "/inscription",
    "/mot-de-passe-oublie",
    "/nouveau-mot-de-passe",
  ],
  compte: [
    "/compte",
    "/compte/demandes",
    "/compte/devis",
    "/compte/profil",
  ],
  admin: [
    "/admin",
    "/admin/apparence",
    "/admin/assistant",
    "/admin/blog",
    "/admin/categories",
    "/admin/clients",
    "/admin/demandes",
    "/admin/devis",
    "/admin/faq",
    "/admin/ia",
    "/admin/locations",
    "/admin/medias",
    "/admin/messages",
    "/admin/navigation",
    "/admin/pages",
    "/admin/parametres",
    "/admin/produits",
    "/admin/produits/nouveau",
    "/admin/seo",
    "/admin/temoignages",
  ],
};

const VIEWPORT_PRESETS = {
  desktop: {
    name: "desktop",
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
  },
  mobile: {
    name: "mobile",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
};

function printHelp() {
  console.log(`
Utilisation : npm run screenshots -- [options]

Options :
  --base-url <url>        URL de base (defaut : http://localhost:3000)
  --output <dir>          Dossier de sortie (defaut : artifacts/screenshots)
  --group <liste>         Groupes : public,auth,compte,admin,all (defaut : all)
  --routes <r1,r2>        Routes supplementaires (separees par des virgules)
  --only-routes <r1,r2>   Capturer uniquement ces routes
  --match <texte>         Filtrer les routes contenant ce texte
  --exclude <texte>       Exclure les routes contenant ce texte
  --viewports <liste>     desktop, mobile ou desktop,mobile (defaut : desktop)
  --concurrency <n>       Onglets en parallele, 1 a 12 (defaut : 4)
  --wait <ms>             Delai supplementaire apres chargement (defaut : 250)
  --timeout <ms>          Timeout de navigation en ms (defaut : 20000)
  --no-full-page          Capturer uniquement la zone visible (viewport)
  --discover              Decouvrir automatiquement 1 produit et 1 article de blog
  --login                 Ouvrir Chromium sur /connexion pour enregistrer la session
  --email <email>         Connexion automatique (ou env SCREENSHOT_EMAIL)
  --password <mdp>        Mot de passe pour --email (ou env SCREENSHOT_PASSWORD)
  --storage-state <path>  Fichier de session Playwright (defaut auto si present)
  --no-auth               Ignorer la session enregistree
  --start-server          Demarrer automatiquement le serveur Next.js si absent
  --prod                  Utiliser "npm run start" avec --start-server
  --strict                Quitter avec code 1 si HTTP >= 400 ou erreur JS
  --no-report             Ne pas generer index.html ni report.json
  -h, --help              Afficher cette aide

Exemples :
  npm run screenshots -- --group public
  npm run screenshots -- --viewports desktop,mobile --discover
  npm run screenshots -- --login --group admin,compte
  npm run screenshots -- --start-server --strict
`.trim());
}

function readOption(name, fallback) {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const next = process.argv[index + 1];
  if (!next || next.startsWith("--")) return fallback;
  return next;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

function normalizeRoute(route) {
  const trimmed = route.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function routeToFilename(route, viewportName, multiViewport) {
  const base = route === "/" ? "accueil" : route.slice(1).replace(/[^a-zA-Z0-9_-]+/g, "_");
  return multiViewport ? `${base}.${viewportName}.png` : `${base}.png`;
}

function inferGroup(route) {
  for (const [group, list] of Object.entries(ROUTE_GROUPS)) {
    if (list.includes(route)) return group;
  }
  if (route.startsWith("/admin")) return "admin";
  if (route.startsWith("/compte")) return "compte";
  return "public";
}

function parseConfig() {
  if (hasFlag("-h") || hasFlag("--help")) {
    printHelp();
    process.exit(0);
  }

  const baseUrl = (readOption("--base-url", process.env.SCREENSHOT_BASE_URL) || "http://localhost:3000").replace(/\/$/, "");
  const outputDir = resolve(readOption("--output", process.env.SCREENSHOT_OUTPUT) || "artifacts/screenshots");
  const groupArg = readOption("--group", "all");
  const extraRoutesArg = readOption("--routes", process.env.SCREENSHOT_ROUTES) || "";
  const onlyRoutesArg = readOption("--only-routes", "") || "";
  const matchFilter = readOption("--match", "");
  const excludeFilter = readOption("--exclude", "");
  const viewportsArg = readOption("--viewports", "desktop");
  const concurrency = Math.max(1, Math.min(12, Number.parseInt(readOption("--concurrency", "4"), 10) || 4));
  const settleMs = Math.max(0, Number.parseInt(readOption("--wait", "250"), 10) || 250);
  const timeoutMs = Math.max(3000, Number.parseInt(readOption("--timeout", "20000"), 10) || 20000);
  const fullPage = !hasFlag("--no-full-page");
  const discover = hasFlag("--discover");
  const login = hasFlag("--login");
  const email = readOption("--email", process.env.SCREENSHOT_EMAIL) || "";
  const password = readOption("--password", process.env.SCREENSHOT_PASSWORD) || "";
  const noAuth = hasFlag("--no-auth");
  const startServer = hasFlag("--start-server");
  const prodServer = hasFlag("--prod");
  const strict = hasFlag("--strict");
  const generateReport = !hasFlag("--no-report");

  const defaultStorageState = resolve("artifacts/auth/storage-state.json");
  const explicitStorage = readOption("--storage-state", process.env.SCREENSHOT_STORAGE_STATE);
  let storageStatePath;
  if (!noAuth) {
    if (explicitStorage) {
      storageStatePath = resolve(explicitStorage);
    } else if (login || (email && password) || existsSync(defaultStorageState)) {
      storageStatePath = defaultStorageState;
    }
  }

  const requestedViewports = viewportsArg
    .split(/[\s,]+/)
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const viewports = requestedViewports.map((name) => {
    if (!VIEWPORT_PRESETS[name]) {
      console.error(`Viewport inconnu : "${name}". Valeurs acceptees : desktop, mobile.`);
      process.exit(1);
    }
    return VIEWPORT_PRESETS[name];
  });
  if (viewports.length === 0) viewports.push(VIEWPORT_PRESETS.desktop);

  let routes = [];
  if (onlyRoutesArg) {
    routes = onlyRoutesArg.split(/[\s,]+/).map(normalizeRoute).filter(Boolean);
  } else {
    const groups = groupArg.split(/[\s,]+/).map((g) => g.trim().toLowerCase()).filter(Boolean);
    const selectedGroups = groups.includes("all") ? Object.keys(ROUTE_GROUPS) : groups;
    for (const g of selectedGroups) {
      if (!ROUTE_GROUPS[g]) {
        console.error(`Groupe inconnu : "${g}". Valeurs acceptees : public, auth, compte, admin, all.`);
        process.exit(1);
      }
      routes.push(...ROUTE_GROUPS[g]);
    }
    routes.push(...extraRoutesArg.split(/[\s,]+/).map(normalizeRoute).filter(Boolean));
  }

  routes = [...new Set(routes)];
  if (matchFilter) routes = routes.filter((r) => r.includes(matchFilter));
  if (excludeFilter) routes = routes.filter((r) => !r.includes(excludeFilter));

  return {
    baseUrl,
    outputDir,
    routes,
    viewports,
    concurrency,
    settleMs,
    timeoutMs,
    fullPage,
    discover,
    login,
    email,
    password,
    storageStatePath,
    startServer,
    prodServer,
    strict,
    generateReport,
  };
}

async function isServerReachable(baseUrl) {
  const url = new URL(baseUrl);
  const port = Number(url.port) || (url.protocol === "https:" ? 443 : 80);
  const host = url.hostname || "localhost";

  // Verifie d'abord l'ouverture du port TCP (evite les faux negatifs lors d'une compilation SSR lente)
  const tcpOpen = await new Promise((resolveTcp) => {
    const socket = createConnection({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolveTcp(ok);
    };
    socket.setTimeout(1500);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
  if (tcpOpen) return true;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(baseUrl, { method: "HEAD", signal: controller.signal, redirect: "manual" });
    clearTimeout(timer);
    return res.status > 0;
  } catch {
    return false;
  }
}

async function ensureServer(config) {
  const alreadyUp = await isServerReachable(config.baseUrl);
  if (alreadyUp) return null;

  if (!config.startServer) {
    console.error(`\nLe serveur est inaccessible sur ${config.baseUrl}.`);
    console.error(`Lancez d'abord "npm run dev" ou utilisez "--start-server".`);
    process.exit(1);
  }

  const url = new URL(config.baseUrl);
  const port = Number(url.port) || (url.protocol === "https:" ? 443 : 80);
  const scriptName = config.prodServer ? "start" : "dev";
  console.log(`Demarrage du serveur ("npm run ${scriptName}" sur le port ${port})...`);

  const child = spawn(`npm run ${scriptName} -- -p ${port}`, [], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: true,
    env: { ...process.env, PORT: String(port) },
  });

  child.stdout?.on("data", (chunk) => {
    const line = chunk.toString().trim();
    if (line.includes("Ready") || line.includes("Local:")) {
      console.log(`[serveur] ${line}`);
    }
  });
  child.stderr?.on("data", (chunk) => {
    const line = chunk.toString().trim();
    if (line) console.error(`[serveur:err] ${line}`);
  });

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      console.error(`Le serveur s'est arrete prematurement (code ${child.exitCode}).`);
      process.exit(1);
    }
    if (await isServerReachable(config.baseUrl)) {
      console.log(`Serveur pret sur ${config.baseUrl}.`);
      return child;
    }
    await new Promise((r) => setTimeout(r, 750));
  }

  child.kill();
  console.error(`Timeout : le serveur n'a pas repondu sur ${config.baseUrl} apres 60s.`);
  process.exit(1);
}

async function runInteractiveLogin(baseUrl, storageStatePath) {
  mkdirSync(resolve(storageStatePath, ".."), { recursive: true });
  console.log("\nOuverture de Chromium pour la connexion...");
  console.log("Connectez-vous sur /connexion (la session sera sauvegardee automatiquement des la redirection).");

  const browser = await chromium.launch({ headless: false });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/connexion`, { waitUntil: "domcontentloaded" });

      let saved = false;
    const trySave = async () => {
      if (saved) return;
      try {
        await context.storageState({ path: storageStatePath });
        saved = true;
      } catch {
        // Contexte deja ferme
      }
    };

    const outcome = await Promise.race([
      page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 300_000 })
        .then(() => "redirected")
        .catch(() => "timeout"),
      new Promise((resolveClose) => page.once("close", () => resolveClose("closed"))),
    ]);

    if (outcome === "redirected") {
      await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => { });
      await new Promise((r) => setTimeout(r, 500));
      await trySave();
    }

    if (!saved) {
      console.error("Connexion interrompue avant la redirection : aucune session enregistree.");
      process.exit(1);
    }
    console.log(`Session enregistree dans : ${storageStatePath}\n`);
  } finally {
    await browser.close().catch(() => { });
  }
}

async function runCredentialLogin(baseUrl, storageStatePath, email, password) {
  mkdirSync(resolve(storageStatePath, ".."), { recursive: true });
  console.log(`Connexion automatique avec ${email}...`);

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/connexion`, { waitUntil: "domcontentloaded" });

    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();

    const redirected = await page
      .waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 15_000 })
      .then(() => true)
      .catch(() => false);

    if (!redirected) {
      const errorText = await page.locator('[role="alert"], .text-destructive').first().textContent().catch(() => null);
      console.error(`Echec de la connexion automatique${errorText ? ` : ${errorText.trim()}` : "."}`);
      process.exit(1);
    }

    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => { });
    await context.storageState({ path: storageStatePath });
    console.log(`Session enregistree dans : ${storageStatePath}\n`);
  } finally {
    await browser.close().catch(() => { });
  }
}

async function discoverDynamicRoutes(browser, baseUrl, storageStatePath) {
  const discovered = [];
  const context = await browser.newContext({
    ...(storageStatePath && existsSync(storageStatePath) ? { storageState: storageStatePath } : {}),
  });
  const page = await context.newPage();
  try {
    const targets = [
      { source: "/catalogue", prefix: "/produits/" },
      { source: "/blog", prefix: "/blog/" },
    ];
    for (const { source, prefix } of targets) {
      try {
        await page.goto(`${baseUrl}${source}`, { waitUntil: "domcontentloaded", timeout: 10_000 });
        const href = await page.evaluate((pfx) => {
          const links = Array.from(document.querySelectorAll("a[href]"));
          const match = links.find((a) => {
            const val = a.getAttribute("href") || "";
            return val.startsWith(pfx) && val.length > pfx.length;
          });
          return match ? match.getAttribute("href") : null;
        }, prefix);
        if (href) discovered.push(href.split("?")[0]);
      } catch {
        // Ignorer si la page source n'est pas disponible
      }
    }
  } finally {
    await context.close();
  }
  return discovered;
}

async function preparePageForScreenshot(page, fullPage, settleMs) {
  // Attendre le chargement des polices Web
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  }).catch(() => { });

  if (fullPage) {
    // Parcourir la page pour declencher les images lazy-load
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll("img[loading='lazy']"));
      for (const img of imgs) img.setAttribute("loading", "eager");

      const step = Math.max(400, window.innerHeight);
      const maxY = document.body.scrollHeight;
      for (let y = 0; y < maxY; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    }).catch(() => { });
  }

  // Attendre le decodage des images visibles (plafonne a 3s)
  await page.evaluate(async () => {
    const pending = Array.from(document.images)
      .filter((img) => !img.complete)
      .map((img) => new Promise((resolveImg) => {
        img.addEventListener("load", resolveImg, { once: true });
        img.addEventListener("error", resolveImg, { once: true });
      }));
    if (pending.length > 0) {
      await Promise.race([
        Promise.all(pending),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    }
  }).catch(() => { });

  if (settleMs > 0) {
    await page.waitForTimeout(settleMs);
  }
}

async function captureSingleTask(context, task, config) {
  const { route, viewport, filename } = task;
  const url = `${config.baseUrl}${route}`;
  const outPath = join(config.outputDir, filename);
  const startedAt = Date.now();
  const consoleErrors = [];
  const pageErrors = [];

  const page = await context.newPage();
  page.setDefaultTimeout(config.timeoutMs);

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: config.timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: Math.min(config.timeoutMs, 5000) }).catch(() => { });
    await preparePageForScreenshot(page, config.fullPage, config.settleMs);

    const status = response ? response.status() : null;
    const finalUrl = new URL(page.url());
    const redirectedToAuth = route !== "/connexion" && finalUrl.pathname.startsWith("/connexion");

    const metrics = await page.evaluate(() => ({
      title: document.title || "",
      hasOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.body.scrollHeight,
    })).catch(() => ({
      title: "",
      hasOverflow: false,
      scrollWidth: 0,
      innerWidth: 0,
      scrollHeight: 0,
    }));

    await page.screenshot({
      path: outPath,
      fullPage: config.fullPage,
      animations: "disabled",
    });

    const durationMs = Date.now() - startedAt;
    const httpError = status !== null && status >= 400;
    const ok = !httpError && pageErrors.length === 0;

    return {
      route,
      group: inferGroup(route),
      viewport: viewport.name,
      filename,
      status,
      finalPathname: finalUrl.pathname,
      redirectedToAuth,
      title: metrics.title,
      hasOverflow: metrics.hasOverflow,
      scrollWidth: metrics.scrollWidth,
      innerWidth: metrics.innerWidth,
      scrollHeight: metrics.scrollHeight,
      consoleErrors,
      pageErrors,
      durationMs,
      ok,
      captureFailed: false,
    };
  } catch (err) {
    return {
      route,
      group: inferGroup(route),
      viewport: viewport.name,
      filename,
      status: null,
      finalPathname: null,
      redirectedToAuth: false,
      title: "",
      hasOverflow: false,
      scrollWidth: 0,
      innerWidth: 0,
      scrollHeight: 0,
      consoleErrors,
      pageErrors: [...pageErrors, err instanceof Error ? err.message : String(err)],
      durationMs: Date.now() - startedAt,
      ok: false,
      captureFailed: true,
    };
  } finally {
    await page.close().catch(() => { });
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtmlReport(results, meta) {
  const total = results.length;
  const failed = results.filter((r) => r.captureFailed || (r.status !== null && r.status >= 400) || r.pageErrors.length > 0).length;
  const authRedirected = results.filter((r) => r.redirectedToAuth).length;
  const overflowCount = results.filter((r) => r.hasOverflow).length;
  const okCount = total - failed;

  const cardsHtml = results.map((r, index) => {
    const isError = r.captureFailed || (r.status !== null && r.status >= 400) || r.pageErrors.length > 0;
    const badges = [];
    if (r.captureFailed) {
      badges.push(`<span class="badge badge-err">ECHEC</span>`);
    } else if (r.status !== null && r.status >= 400) {
      badges.push(`<span class="badge badge-err">HTTP ${r.status}</span>`);
    } else if (r.status !== null) {
      badges.push(`<span class="badge badge-ok">HTTP ${r.status}</span>`);
    }
    if (r.redirectedToAuth) {
      badges.push(`<span class="badge badge-warn">Redirige &rarr; ${escapeHtml(r.finalPathname)}</span>`);
    }
    if (r.hasOverflow) {
      badges.push(`<span class="badge badge-warn">Overflow ${r.scrollWidth}px &gt; ${r.innerWidth}px</span>`);
    }
    if (r.consoleErrors.length > 0 || r.pageErrors.length > 0) {
      badges.push(`<span class="badge badge-err">${r.consoleErrors.length + r.pageErrors.length} err JS</span>`);
    }

    const errorsDetail = [...r.pageErrors, ...r.consoleErrors].slice(0, 3)
      .map((e) => `<div class="err-line">${escapeHtml(e)}</div>`)
      .join("");

    const thumbHtml = r.captureFailed
      ? `<div class="thumb-empty">Capture echouee</div>`
      : `<img src="${escapeHtml(r.filename)}" alt="${escapeHtml(r.route)}" loading="lazy" onclick="openModal(${index})">`;

    return `
      <article class="card"
        data-group="${escapeHtml(r.group)}"
        data-viewport="${escapeHtml(r.viewport)}"
        data-route="${escapeHtml(r.route.toLowerCase())}"
        data-status="${isError ? "error" : r.redirectedToAuth ? "auth" : r.hasOverflow ? "overflow" : "ok"}">
        <div class="thumb">${thumbHtml}</div>
        <div class="card-body">
          <div class="card-top">
            <code class="route">${escapeHtml(r.route)}</code>
            <span class="vp">${escapeHtml(r.viewport)}</span>
          </div>
          <div class="badges">${badges.join("")}</div>
          <div class="meta">${r.durationMs} ms &middot; ${r.scrollHeight}px haut</div>
          ${errorsDetail}
        </div>
      </article>
    `;
  }).join("\n");

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rapport Captures - ESIL Location</title>
  <style>
    :root { color-scheme: dark; --bg: #0b0d12; --card: #141821; --border: #232938; --text: #e6eaf2; --muted: #8b95a7; --ok: #10b981; --warn: #f59e0b; --err: #ef4444; --accent: #3b82f6; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); padding: 24px; }
    header { max-width: 1440px; margin: 0 auto 20px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .sub { color: var(--muted); font-size: 13px; }
    .stats { max-width: 1440px; margin: 0 auto 20px; display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .stat { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
    .stat-val { font-size: 24px; font-weight: 700; }
    .stat-lbl { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .toolbar { max-width: 1440px; margin: 0 auto 20px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    input[type="search"], select { background: var(--card); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 8px 12px; font-size: 13px; }
    input[type="search"] { min-width: 240px; flex: 1; max-width: 360px; }
    .grid { max-width: 1440px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; }
    .card.hidden { display: none; }
    .thumb { height: 220px; background: #07090d; overflow: hidden; border-bottom: 1px solid var(--border); display: flex; align-items: flex-start; justify-content: center; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; object-position: top; cursor: zoom-in; transition: transform .15s; }
    .thumb img:hover { transform: scale(1.02); }
    .thumb-empty { align-self: center; color: var(--err); font-size: 13px; }
    .card-body { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
    .card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .route { font-size: 13px; font-weight: 600; color: #93c5fd; word-break: break-all; }
    .vp { font-size: 11px; color: var(--muted); border: 1px solid var(--border); padding: 2px 6px; border-radius: 99px; }
    .badges { display: flex; flex-wrap: wrap; gap: 6px; }
    .badge { font-size: 11px; padding: 2px 8px; border-radius: 99px; font-weight: 600; }
    .badge-ok { background: rgba(16,185,129,.15); color: #34d399; }
    .badge-warn { background: rgba(245,158,11,.15); color: #fbbf24; }
    .badge-err { background: rgba(239,68,68,.15); color: #f87171; }
    .meta { font-size: 12px; color: var(--muted); }
    .err-line { font-size: 11px; color: #fca5a5; background: rgba(239,68,68,.08); padding: 6px 8px; border-radius: 6px; word-break: break-word; }
    .modal { position: fixed; inset: 0; background: rgba(0,0,0,.86); display: none; align-items: center; justify-content: center; padding: 24px; z-index: 50; }
    .modal.open { display: flex; }
    .modal-inner { max-width: 94vw; max-height: 92vh; overflow: auto; background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 12px; }
    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 12px; }
    .modal-inner img { max-width: 100%; height: auto; display: block; border-radius: 6px; }
    .btn { background: var(--border); color: var(--text); border: 0; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-size: 13px; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Rapport de captures — ESIL Location</h1>
      <div class="sub">${escapeHtml(meta.baseUrl)} &middot; ${escapeHtml(meta.generatedAt)} &middot; ${(meta.totalDurationMs / 1000).toFixed(1)}s</div>
    </div>
  </header>
  <section class="stats">
    <div class="stat"><div class="stat-val">${total}</div><div class="stat-lbl">Captures totales</div></div>
    <div class="stat"><div class="stat-val" style="color:var(--ok)">${okCount}</div><div class="stat-lbl">Reussies</div></div>
    <div class="stat"><div class="stat-val" style="color:var(--warn)">${authRedirected}</div><div class="stat-lbl">Redirigees (/connexion)</div></div>
    <div class="stat"><div class="stat-val" style="color:var(--warn)">${overflowCount}</div><div class="stat-lbl">Overflow horizontal</div></div>
    <div class="stat"><div class="stat-val" style="color:var(--err)">${failed}</div><div class="stat-lbl">Erreurs HTTP / JS</div></div>
  </section>
  <section class="toolbar">
    <input type="search" id="search" placeholder="Filtrer par route (ex: /admin, /catalogue)...">
    <select id="groupFilter">
      <option value="all">Tous les groupes</option>
      <option value="public">Public</option>
      <option value="auth">Auth</option>
      <option value="compte">Compte</option>
      <option value="admin">Admin</option>
    </select>
    <select id="statusFilter">
      <option value="all">Tous les statuts</option>
      <option value="ok">OK</option>
      <option value="auth">Redirigees (/connexion)</option>
      <option value="overflow">Overflow horizontal</option>
      <option value="error">Erreurs HTTP / JS</option>
    </select>
  </section>
  <main class="grid" id="grid">
    ${cardsHtml}
  </main>
  <div class="modal" id="modal" onclick="if(event.target===this) closeModal()">
    <div class="modal-inner">
      <div class="modal-head">
        <code id="modalTitle" class="route"></code>
        <button class="btn" onclick="closeModal()">Fermer (Esc)</button>
      </div>
      <img id="modalImg" src="" alt="">
    </div>
  </div>
  <script>
    const data = ${JSON.stringify(results.map((r) => ({ route: r.route, viewport: r.viewport, filename: r.filename })))};
    const search = document.getElementById("search");
    const groupFilter = document.getElementById("groupFilter");
    const statusFilter = document.getElementById("statusFilter");
    const cards = Array.from(document.querySelectorAll(".card"));

    function applyFilters() {
      const q = search.value.trim().toLowerCase();
      const g = groupFilter.value;
      const s = statusFilter.value;
      for (const card of cards) {
        const matchQ = !q || card.dataset.route.includes(q);
        const matchG = g === "all" || card.dataset.group === g;
        const matchS = s === "all" || card.dataset.status === s;
        card.classList.toggle("hidden", !(matchQ && matchG && matchS));
      }
    }
    search.addEventListener("input", applyFilters);
    groupFilter.addEventListener("change", applyFilters);
    statusFilter.addEventListener("change", applyFilters);

    function openModal(index) {
      const item = data[index];
      if (!item) return;
      document.getElementById("modalTitle").textContent = item.route + " (" + item.viewport + ")";
      document.getElementById("modalImg").src = item.filename;
      document.getElementById("modal").classList.add("open");
    }
    function closeModal() {
      document.getElementById("modal").classList.remove("open");
    }
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  </script>
</body>
</html>`;
}

async function main() {
  const config = parseConfig();
  mkdirSync(config.outputDir, { recursive: true });

  const serverChild = await ensureServer(config);
  const cleanupServer = () => {
    if (serverChild && serverChild.exitCode === null && serverChild.pid) {
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/pid", String(serverChild.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        serverChild.kill("SIGTERM");
      }
    }
  };
  process.on("SIGINT", () => {
    cleanupServer();
    process.exit(130);
  });

  const startedAll = Date.now();
  try {
      if (config.email && config.password && config.storageStatePath) {
        await runCredentialLogin(config.baseUrl, config.storageStatePath, config.email, config.password);
      } else if (config.login && config.storageStatePath) {
        await runInteractiveLogin(config.baseUrl, config.storageStatePath);
      }

      const browser = await chromium.launch({ headless: true });
      try {
        let routes = [...config.routes];
        if (config.discover) {
          const discovered = await discoverDynamicRoutes(browser, config.baseUrl, config.storageStatePath);
          if (discovered.length > 0) {
            console.log(`Routes dynamiques decouvertes : ${discovered.join(", ")}`);
            routes = [...new Set([...routes, ...discovered])];
          }
        }

        if (routes.length === 0) {
          console.log("Aucune route a capturer.");
          return;
        }

        const multiViewport = config.viewports.length > 1;
        const tasks = [];
        for (const viewport of config.viewports) {
          for (const route of routes) {
            tasks.push({
              route,
              viewport,
              filename: routeToFilename(route, viewport.name, multiViewport),
            });
          }
        }

        const hasAuth = Boolean(config.storageStatePath && existsSync(config.storageStatePath));
        console.log(`Captures : ${tasks.length} tache(s) (${routes.length} route(s) x ${config.viewports.length} viewport(s))`);
        console.log(`URL : ${config.baseUrl} | Concurrence : ${config.concurrency} | Session : ${hasAuth ? config.storageStatePath : "anonyme"}`);
        console.log(`Sortie : ${config.outputDir}\n`);

        const results = new Array(tasks.length);
        let cursor = 0;

        // Un contexte par viewport (partage cookies/storageState)
        const contexts = new Map();
        for (const vp of config.viewports) {
          const context = await browser.newContext({
            viewport: vp.viewport,
            isMobile: vp.isMobile,
            hasTouch: vp.hasTouch,
            deviceScaleFactor: vp.deviceScaleFactor,
            reducedMotion: "reduce",
            ...(hasAuth ? { storageState: config.storageStatePath } : {}),
          });
          contexts.set(vp.name, context);
        }

        async function worker() {
          while (true) {
            const idx = cursor++;
            if (idx >= tasks.length) break;
            const task = tasks[idx];
            const context = contexts.get(task.viewport.name);
            const res = await captureSingleTask(context, task, config);
            results[idx] = res;

            const tag = res.captureFailed
              ? "ECHEC"
              : res.status !== null && res.status >= 400
                ? `HTTP ${res.status}`
                : res.redirectedToAuth
                  ? `REDIR -> ${res.finalPathname}`
                  : "OK";
            const notes = [];
            if (res.hasOverflow) notes.push("overflow");
            if (res.consoleErrors.length) notes.push(`${res.consoleErrors.length} console-err`);
            if (res.pageErrors.length) notes.push(`${res.pageErrors.length} page-err`);
            const suffix = notes.length ? ` [${notes.join(", ")}]` : "";
            console.log(`[${String(idx + 1).padStart(2, "0")}/${tasks.length}] (${task.viewport.name}) ${task.route} -> ${tag} (${res.durationMs}ms)${suffix}`);
          }
        }

        const workerCount = Math.min(config.concurrency, tasks.length);
        await Promise.all(Array.from({ length: workerCount }, () => worker()));

        for (const ctx of contexts.values()) {
          await ctx.close();
        }

        const totalDurationMs = Date.now() - startedAll;
        if (config.generateReport) {
          const meta = {
            baseUrl: config.baseUrl,
            generatedAt: new Date().toISOString(),
            totalDurationMs,
            authenticated: hasAuth,
          };
          writeFileSync(join(config.outputDir, "report.json"), JSON.stringify({ meta, results }, null, 2));
          writeFileSync(join(config.outputDir, "index.html"), buildHtmlReport(results, meta));
        }

        const captureFailures = results.filter((r) => r.captureFailed).length;
        const httpOrJsErrors = results.filter((r) => !r.ok).length;
        const authRedirects = results.filter((r) => r.redirectedToAuth).length;
        const overflows = results.filter((r) => r.hasOverflow).length;

        console.log(`\nTermine en ${(totalDurationMs / 1000).toFixed(1)}s : ${results.length - captureFailures}/${results.length} captures ecrites.`);
        if (authRedirects > 0) console.log(`Info : ${authRedirects} route(s) redirigee(s) vers /connexion (utilisez --login pour capturer l'espace connecte).`);
        if (overflows > 0) console.log(`Attention : ${overflows} page(s) avec debordement horizontal.`);
        if (httpOrJsErrors > 0) console.log(`Erreurs HTTP/JS detectees sur ${httpOrJsErrors} capture(s).`);
        if (config.generateReport) {
          console.log(`Rapport HTML : ${relative(process.cwd(), join(config.outputDir, "index.html"))}`);
        }

        if (captureFailures > 0 || (config.strict && httpOrJsErrors > 0)) {
          process.exitCode = 1;
        }
      } finally {
        await browser.close();
      }
    } finally {
      cleanupServer();
    }
  }

main().catch((err) => {
    console.error("Erreur fatale :", err);
    process.exit(1);
  });
