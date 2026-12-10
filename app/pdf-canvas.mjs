import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/build/pdf.mjs';
import workerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc=workerURL;
export function loadQuotationPDF(bytes){return getDocument({data:bytes,isEvalSupported:false,useSystemFonts:false});}
