# Current reader architecture

This document describes the browser-native published reader.

## Source map

The default branch contains current reader source and is the GitHub Pages publication source.

| Component | Responsibility |
|---|---|
| [Landing](https://github.com/MarcoWhyVenturi/wend-book/blob/main/index.html) and [home.js](https://github.com/MarcoWhyVenturi/wend-book/blob/main/home-v9/home.js) | Language selection, entry links, audio preferences and title artwork. |
| [reader.html](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/reader.html) | Semantic navigation, reading viewport, audio and page controls. |
| [reader.js](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/reader.js) | Route resolution, image loading, transactional navigation, canvas renderer, input, preferences and mobile leaf positioning. |
| [manifest.json](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/manifest.json) / [manifest.js](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/manifest.js) | Locale-specific ordered source/part mappings; paths, artwork notes, revision and leaf anchors. The JavaScript assignment mirrors the JSON schema. |
| [reader.css](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/reader.css), [royal UI](https://github.com/MarcoWhyVenturi/wend-book/tree/main/royal-ui) | Responsive layout, static art layers, visual controls and accessible focus. |
| [reader-flame.js](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/reader-flame.js) | Decorative animated flame layer, separate from the page-turn canvas. |

## How a page turn works

```mermaid
flowchart LR
  A["Arrow, keyboard, selector, or deep link"] --> B["Resolve locale/source/part"]
  B --> C["Bounded image cache"]
  C --> D{"Decoded plate ready?"}
  D -- No --> E["Loading feedback; retain displayed view"]
  E --> F["Fetch and decode; reject stale request"]
  D -- Yes --> G["Commit route + image + folio"]
  F --> G
  G --> H["Canvas 2D page-turn animation"]
  G --> I["Prefetch adjacent views only"]
```

The image loader treats navigation as a transaction. The requested hash is resolved against the selected locale's row collection. The rendered image, localized folio label and available next/previous controls are committed only when the requested plate finishes decoding. A generation/request token prevents stale loads from committing after an explicit route change. Repeated arrow clicks while a cold page is pending are ignored rather than queued to skip unseen pages. A failed load leaves the last committed view intact.

The decoded-image cache retains at most the current and adjacent views after commitment. The next image is requested first at low priority, followed by the previous image. Explicit navigation cancels unrelated pending entries; data-saving mode skips speculative neighbor prefetch.

The animation takes the old and new decoded images and draws a folded paper motion into a transient Canvas 2D layer. It uses authored leaf silhouettes and dozens of horizontal-position strips, with shading and clipping, rather than rotating the entire background. The static leather binding, desk, lamp, metal fittings and navigation remain separate. The canvas is disposed when the transition finishes. Reduced-motion mode bypasses this animation.

## Rendering model and responsive behavior

- **Desktop:** the full illustrated spread, positioned on the desk with persistent controls.
- **Narrow viewports:** the same high-resolution plate, panned to left or right reading anchors rather than scaled down to a miniature two-page spread. The original plate remains 2880×1920.
- **Routes:** hash-based source and optional part/locale, e.g. `#/epilogue/4?lang=en`. Different locales can have different subdivision counts; the manifest is authoritative. The illustrated prologue uses source 0; existing numbered source/part URLs keep their original artwork. New interludes are appended to sources 2 and 12. Pages can be linked directly without a server rewrite.
- **State:** language and audio preferences are stored on the device. Navigation, keyboard controls, and focus styles are implemented in the browser.
- **Assets:** versioned URLs permit browser caching while allowing individual corrected plates to invalidate their own cache entries.

## Measured performance

In the December 2026 v33 revision, the loader and paper-turn path were optimized without re-encoding or replacing any of the 214 existing plates. The [reader engine](https://github.com/MarcoWhyVenturi/wend-book/blob/main/edition-v8/reader.js) contains the implementation.

A controlled cloud-Chromium comparison used identical reader routes, forced cold-image delay and CPU throttling. These are engineering measurements from that environment, not real-user telemetry or a universal speed guarantee:

| Measurement | v32 baseline | v33 |
|---|---:|---:|
| Click to first turn-canvas mutation, normal test | 309–344 ms | 3–4 ms |
| Same measurement with CPU throttling | 559–621 ms | 18–21 ms |

The measurement is onset of the transition layer, not the completion time of the paper animation. In public CDN checks after releasing v33, warmed neighbor navigation completed in 31–161 ms. Cold views remain dependent on network throughput and the multi-megabyte original artwork. The reader shows loading feedback immediately instead of advancing the displayed folio prematurely.

## Verification and limits

```sh
python3 -m unittest discover -s tools -v
python3 tools/check_reader.py --url https://marcowhyventuri.github.io/wend-book/
```

The checker tests manifest parity and structure plus asset availability; remote HEAD is deliberately not a download of the art or audio. For visual review, inspect desktop and single-leaf mobile reading, all three locale selections, first/last routes, deep links, rapid consecutive controls, loading and retry behavior, and reduced-motion mode.

The printed pages are illustration-led raster plates, which preserve composition and typography across devices. This also limits selectable text, full-text search and screen-reader access to the prose; image descriptions and labeled controls are not equivalent to an accessible textual edition. Basic direct-copy deterrents should not be confused with DRM or security.

## Source and release discipline

The default branch is the publication source for GitHub Pages. Work on isolated changes, validate the resulting reader, and review exact changed paths before merging. The integrity workflow uses read-only repository permissions and does not deploy directly.
