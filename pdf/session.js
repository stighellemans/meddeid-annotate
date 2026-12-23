// One isolated worker per open PDF. Serial calls prevent a stale page from
// becoming the active document while a different request is still in flight.
export function createSession() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  let pending, ready = false, failed = false;
  worker.onmessage = ({ data }) => {
    if (data.ready) {
      ready = true;
      pending?.send();
      return;
    }
    const { resolve, reject } = pending;
    pending = null;
    if (data.error) reject(Error());
    else resolve(data.result);
  };
  worker.onerror = event => {
    event.preventDefault();
    failed = true;
    pending?.reject(Error());
    pending = null;
  };
  return {
    run(action, arg) {
      if (pending || failed) throw Error('Worker unavailable');
      return new Promise((resolve, reject) => {
        const send = () => worker.postMessage({ action, arg }, action === 'open' ? [arg.buffer] : []);
        pending = { resolve, reject, send };
        if (ready) send();
      });
    },
    close() {
      failed = true;
      worker.terminate();
      pending?.reject(Error());
    },
  };
}

export async function renderPage(session, index) {
  const page = await session.run('page', index);
  const bitmap = await createImageBitmap(new Blob([page.png], { type: 'image/png' }));
  return { ...page, png: undefined, bitmap, index };
}

export function snapshot(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(Error()), 'image/png'));
}

export function download(bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'meddeid-gecontroleerd.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
