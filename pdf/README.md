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
