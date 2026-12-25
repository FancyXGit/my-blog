import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import icon from "astro-icon";
import robotsTxt from "astro-robots-txt";
import webmanifest from "astro-webmanifest";
import { defineConfig, envField } from "astro/config";
import { createLocalAssetsMiddleware } from "./scripts/local-assets-middleware.mjs";
import { assetBases, canonicalOrigin, mirrorOrigin, siteConfig } from "./src/site.config";
import { DEFAULT_PALETTE, THEME_PALETTES } from "./src/theme.config";

// Remark plugins
import remarkDirective from "remark-directive"; /* handle ::: directives as nodes */
import remarkMath from "remark-math";
import { remarkAdmonitions } from "./src/plugins/remark-admonitions"; /* add admonitions */
import { remarkAssetBase } from "./src/plugins/remark-asset-base"; /* prefix /image/ with the build's asset host */
import { remarkHasMath } from "./src/plugins/remark-has-math"; /* flag math pages for on-demand KaTeX CSS */
import { remarkReadingTime } from "./src/plugins/remark-reading-time";
import { remarkLinebreakParagraph } from "./src/plugins/remark-linebreak-paragraph";

// Rehype plugins
import rehypeExternalLinks from "rehype-external-links";
import rehypeKatex from "rehype-katex";
import rehypeUnwrapImages from "rehype-unwrap-images";
import { rehypeImageAttrs } from "./src/plugins/rehype-image-attrs"; /* lazy body images */
import { rehypeImageCaption } from "./src/plugins/rehype-image-caption"; /* alt as figure captions */
import { rehypeMathWrapper } from "./src/plugins/rehype-math-wrapper"; /* horizontal scroll for wide inline math */
import { rehypeTableWrapper } from "./src/plugins/rehype-table-wrapper"; /* horizontal scroll for wide tables */
import { rehypeTasklistA11y } from "./src/plugins/rehype-tasklist-a11y"; /* aria-label on GFM task checkboxes */

import rehypePrettyCode from "rehype-pretty-code";
import {
  transformerMetaHighlight,
  transformerNotationDiff,
} from "@shikijs/transformers";

// https://astro.build/config
// One explicit build target drives every deployment difference (canonical site,
// asset origin and output dir). `cn` is the primary site, `top` the overseas mirror.
const deployTarget: "cn" | "top" = process.env.DEPLOY_TARGET === "top" ? "top" : "cn";
const siteURL =
  process.env.SITE_URL ??
  `${deployTarget === "top" ? mirrorOrigin : canonicalOrigin}/`;
// Asset origin for this build: override with ASSET_BASE (empty string = same origin).
const assetBase = process.env.ASSET_BASE ?? assetBases[deployTarget];
const defaultPalette = THEME_PALETTES[DEFAULT_PALETTE];

export default defineConfig({
  image: {
    domains: ["webmention.io"],
  },
  integrations: [
    icon(),
    tailwind({
      applyBaseStyles: false,
      nesting: true,
    }),
    sitemap(),
    mdx(),
    robotsTxt(),
    webmanifest({
      // See: https://github.com/alextim/astro-lib/blob/main/packages/astro-webmanifest/README.md
      /**
       * required
       **/
      name: siteConfig.title,
      /**
       * optional
       **/
      // short_name: "Astro_Citrus",
      description: siteConfig.description,
      lang: siteConfig.lang,
      icon: "public/icon-512x512.png", // the source for generating favicon & icons
      icons: [
        {
          src: "icons/apple-touch-icon.png", // used in src/components/BaseHead.astro L:26
          sizes: "180x180",
          type: "image/png",
        },
        {
          src: "icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
      start_url: "/",
      background_color: defaultPalette.manifest.backgroundColor,
      theme_color: defaultPalette.manifest.themeColor,
      display: "standalone",
      config: {
        insertFaviconLinks: false,
        insertThemeColorMeta: false,
        insertManifestLink: false,
      },
    }),
  ],
  markdown: {
    syntaxHighlight: false,

    remarkPlugins: [
      remarkReadingTime,
      remarkMath,
      remarkHasMath,
      remarkDirective,
      remarkAdmonitions,
      remarkLinebreakParagraph,
      [remarkAssetBase, { base: assetBase }],
    ],
    remarkRehype: {
      footnoteLabelProperties: {
        className: [""],
      },
      footnoteBackContent: "⤴",
    },

    rehypePlugins: [
      rehypeKatex,
      [
        rehypeExternalLinks,
        {
          rel: ["nofollow", "noreferrer"],
          target: "_blank",
        },
      ],

      [
        rehypePrettyCode,
        {
          theme: {
            light: "rose-pine-dawn", // after changing the theme, the server needs to be restarted
            dark: "rose-pine", // after changing the theme, the server needs to be restarted
          },

          transformers: [transformerNotationDiff(), transformerMetaHighlight()],
        },
      ],
      rehypeUnwrapImages,
      rehypeImageCaption,
      [rehypeImageAttrs, { assetBase }],
      rehypeMathWrapper,
      rehypeTableWrapper,
      rehypeTasklistA11y,
    ],
  },
  // https://docs.astro.build/en/guides/prefetch/
  prefetch: true,
  // Per-target output so one CI job can build both variants (`dist`, `dist-top`).
  outDir: process.env.OUT_DIR ?? "./dist",
  // Set by `DEPLOY_TARGET` / `SITE_URL`; defaults to the primary mainland site.
  site: siteURL,
  vite: {
    define: {
      __DEPLOY_TARGET__: JSON.stringify(deployTarget),
      __ASSET_BASE__: JSON.stringify(assetBase),
    },
    plugins: [
      {
        name: "local-assets-fallback",
        apply: "serve",
        configureServer(server) {
          server.middlewares.use(
            createLocalAssetsMiddleware({
              fallbackOrigin: canonicalOrigin,
            }),
          );
        },
      },
    ],
    build: {
      sourcemap: false,
    },
  },
  env: {
    schema: {
      WEBMENTION_API_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      WEBMENTION_URL: envField.string({
        context: "client",
        access: "public",
        optional: true,
      }),
      WEBMENTION_PINGBACK: envField.string({
        context: "client",
        access: "public",
        optional: true,
      }),
      STATS_API: envField.string({
        context: "client",
        access: "public",
        optional: true,
      }),
    },
  },
  server: {
    port: 45873,
    host: true,
  },
});
