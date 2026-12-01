/**
 * Next merges metadata shallowly: a page-level `openGraph` replaces the root layout's one entirely.
 * Spread this into every page-level openGraph so shares keep the site name and locale.
 */
export const siteOpenGraph = { siteName: "ESIL-LOCATION", locale: "fr_FR" } as const;
