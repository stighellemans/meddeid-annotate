import { open, readPage, findAll, exportPdf } from './document.js';

let doc;
const actions = {
  open(bytes) {
    doc = open(bytes);
    return doc.countPages();
  },
  page: index => readPage(doc, index),
  search: query => findAll(doc, query),
  export: pages => exportPdf(pages),
};

self.onmessage = async ({ data: { action, arg } }) => {
  try {
    const result = await actions[action](arg);
    self.postMessage({ result }, result.png ? [result.png.buffer] : []);
  } catch {
    self.postMessage({ error: true });
  }
};

// WASM initialization is asynchronous. Do not lose early messages.
self.postMessage({ ready: true });
