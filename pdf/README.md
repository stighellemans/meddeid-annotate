# MedDeID PDF viewer

The PDF engine runs in a disposable browser worker. Each source page is
rendered with MuPDF at up to 180 dpi, capped at 4096 pixels per side. Character
positions and the UTF-16 detection string come from the same structured text
walk. The viewer stores coordinates in those raster pixels, so zoom never
changes the mask. Drawing across a letter includes its extracted character
bounds. PDF glyph bounds and extracted text can differ from visible ink.
Inspect images, handwriting, codes, headers and margins yourself.

Export consumes only reviewed PNG images and page sizes. It creates a new,
non-searchable document, with no transfer of original PDF objects, metadata,
signatures, forms, attachments or OCR layers. Anything visible outside a mask
remains visible in that new file. This is a review tool, not a guarantee of
anonymity. Use synthetic fixtures for development and validate locally before
clinical use.

## Run or embed

Run `npm ci` and `npm run dev:client -- --host 127.0.0.1` from the repository
root and open `/pdf/`. The standalone screen starts with two synthetic pages,
including a simulated scan. Open or drop a PDF to replace the example. There
is no upload, session recovery, OCR or automatic detection by default.
Closing the file or reloading discards the session. Use an approved download
location and a browser without data-collecting extensions for sensitive work.

- **Tekst** selects a word on click, or a range by dragging. **Vak** draws
  a box. Move it or drag a corner. Select a mark to edit its label or delete it.
  The panel lists the current page. Search marks all text-layer hits throughout
  the document. Check every page even after a successful search or detection.
- Press the same keys as in Annotate to change a selected mark or choose
  the type for the next mark when nothing is selected. **Esc** clears selection.
  For example, **N** then **Z** labels a caregiver name. A category keeps a
  compatible subtype or selects its first valid subtype. Expand **Sneltoetsen**
  for clickable keys. The bindings come from `config/label-shortcuts.json`.
- **Afschermen** opens the per-type settings. All 15 types start enabled.
  Unchecked types keep their editable annotations with dashed outlines, but
  their marks are skipped when painting the result. Enabled overlapping marks
  still take precedence. This applies to manual marks, search and suggestions
  across all pages. The choice lasts for the current tab until reload, including
  subsequent files. It does not configure detection or change transmitted text.
  Applying a change discards the reviewed images of affected pages.
- **Resultaat** displays the actual flattened pixels. Confirm each page.
  Changing any mark invalidates review on all affected pages. Download requires
  a complete review and at least one enabled mark. Very large documents may exhaust
  browser memory since the reviewed images stay in memory until closing.

`npm run build:pdf` produces `dist/pdf/`, including the worker, WASM and
notices. Serve this folder via HTTP on loopback or HTTPS. `npm run build`
includes it alongside Annotate. Use `npm test` and, after building and installing
Playwright Chromium, `npm run test:pdf` for the end-to-end check.

For embedding, include `viewer.css` and import `mount` from `viewer.js` on a
dedicated page with an empty container (use an ID other than `pdf-viewer`).
`mount(container, detector)` returns a teardown function. Omit the detector
for local-only review. A host may supply `{ destination, detect(text) }` where
`detect` resolves to `{ spans: [{ start, length, label }], warnings: 0 }` with
UTF-16 offsets, canonical MedDeID labels and a warning count.

For the standalone build only, an operator can add
`data-meddeid="/approved/deidentify"` to the `pdf-viewer` element in the
served HTML. This requires a trusted same-origin reverse proxy to a MedDeID
nl-BE service. Secure the proxy, keep credentials server-side and disable
body logging. After explicit confirmation the viewer sends the **original
text of the current page**, including marked content, for suggestions.
No PDF bytes, filename, images or drawn boxes are sent. Inspect, relabel or
delete suggestions before confirming the result.
