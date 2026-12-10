import PreviewWorker from './quotation-preview.worker.mjs?worker';

// Vite's worker constructor uses the served asset URL directly. Resolving a
// relative URL against import.meta.url breaks in Vinext's virtual client files.
export const createPreviewWorker=()=>new PreviewWorker();
