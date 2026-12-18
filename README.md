# DStory

**DStory** is a modeling tool for _Domain Storytelling_, a Domain-Driven Design technique that tells a business process as a sequence of pictured sentences: an actor performs an activity on a work object, step by step. Inspired by [egon.io](https://egon.io), it runs entirely in the browser, with no account and no server.

Draw actors and work objects from a customizable palette, and connect them with numbered activities that form the story. Group elements in frames, add annotations, and color actors, work objects, frames, annotations and activities. Describe each story's scope (granularity: coarse or fine; point in time: as-is or to-be; purity: pure or digitalized) and the sentences that start and end it. The story can also be read as text, one numbered sentence per step ("Customer places Order with Seller."), to copy or download as Markdown, alongside a dictionary of its actors and work objects where each term can get a definition (shown as a tooltip on the canvas). Replay mode plays it back step by step with each step's sentence, from its start sentence to its end sentence, so you can tell it during a workshop.

Editing is built for speed: copy/paste, create a connected element by dropping an arrow on empty space, alignment, snap-to-grid, undo. Stories are saved automatically in the browser and can be organized into folders; the whole library can be backed up to a single file and restored (merged) later, with a reminder when the last backup gets old. Share them by link (the story is compressed into the link itself, never sent to a server; the recipient previews it read-only and can save it to their library) or as `.dstory.json` files, export them as PNG or SVG images, and import egon.io files (`.egn`, `.egn.svg`, `.dst`).

The interface is available in English and French (browser language by default, switchable from the header).

DStory is free software under the GPL-3.0 license, built with React, React Flow, Mantine and Tailwind.

## Getting started

Requires Node 22 (`nvm use`) and pnpm.

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm check    # lint, tests, production build
pnpm e2e      # end-to-end tests (Playwright, Chromium)
```

## Deployment

DStory is a static site: the Vite build (`dist/`) is served as is. On Cloudflare Pages, connect the repository with build command `pnpm check`, output directory `dist` and environment variable `NODE_VERSION=22`. HTTP headers are defined in [public/\_headers](public/_headers).

## License

```
DStory — Domain Storytelling modeler
Copyright (C) 2026 DStory contributors

This program is free software: you can redistribute it and/or modify it under the terms of
the GNU General Public License as published by the Free Software Foundation, either version 3
of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
See the GNU General Public License for more details.
```

The full text is in [LICENSE](LICENSE). DStory contains no code from egon.io: only its file format (for import) and its icon names are used. Icons come from [Lucide](https://lucide.dev) (ISC).
