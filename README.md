# Wend: The Age of Battles and Kings

**An interactive dark-fantasy illustrated chronicle**, returning to the world first created in 2018. Read in Russian, Ukrainian or English.

**Project co-creators:** [Marco Venturi (Maruco Why)](https://github.com/MarcoWhyVenturi) and [Serhii Slobodyanuk](https://github.com/serdyanuk) (Plutmarc Games). Together they created the original browser RPGs and revived their shared world as this interactive chronicle.

**[Read the book](https://marcowhyventuri.github.io/wend-book/)** · **[Reader engine](edition-v8/reader.js)** · **[Technical architecture](docs/reader-architecture.md)**

The reader is a browser-native application: semantic HTML, CSS, modern JavaScript, the Canvas 2D API and versioned WebP artwork. A custom paper-turn renderer, transactional image loading, localized deep links and responsive single-leaf reading form the core experience.

No runtime framework, backend, bundler or client API credentials are needed for this edition. The current reader serves 26 numbered source spreads, an illustrated prologue and two interludes as 223 localized reading views. The original numbered sources and reading links are unchanged.

## Source layout

| Path | Responsibility |
|---|---|
| [`index.html`](index.html), [`home-v9/`](home-v9/) | Illustrated landing, localized entry point and audio preferences |
| [`edition-v8/reader.js`](edition-v8/reader.js) | Route resolution, transactional image cache, paper-turn Canvas renderer, keyboard and mobile reading |
| [`edition-v8/manifest.json`](edition-v8/manifest.json), [`manifest.js`](edition-v8/manifest.js) | Ordered source/part mappings for three locales, image revisions and reading anchors |
| [`edition-v8/spreads/`](edition-v8/spreads/) | Current versioned localized print plates |
| [`royal-ui/`](royal-ui/) | Visual controls and styles |
| [`tools/`](tools/) | Dependency-free integrity checker and offline regression tests |

## Run locally

Requirements: Git and Python 3.10+. The full checkout includes artwork, so allow for its size.

```sh
git clone https://github.com/MarcoWhyVenturi/wend-book.git
cd wend-book
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). The current reader runs directly from source; there is no build step.

## Validate

```sh
python3 -m unittest discover -s tools -v
python3 tools/check_reader.py --root .
```

A Git-tree check verifies the current source revision without downloading image blobs, useful in sparse checkouts and CI:

```sh
python3 tools/check_reader.py --git-ref HEAD
```

A read-only live check uses HEAD requests instead of downloading the artwork:

```sh
python3 tools/check_reader.py --url https://marcowhyventuri.github.io/wend-book/
```

The checker compares the JSON and runtime manifests, checks source/part ordering, localized path safety and leaf anchors, then validates every referenced plate and key runtime file. Local checks also validate WebP headers. It is an integrity check, not a visual or accessibility certification.

## Source and release

- `main` is the current source and GitHub Pages publication branch. Validate source changes before releasing.

[Credits and acknowledgements](edition-v8/credits.md)

Original book author: **Marco Venturi (Maruco Why)**. Co-creator of the game universe and project: **Serhii Slobodyanuk**.
