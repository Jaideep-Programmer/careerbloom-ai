import JSZip from 'jszip';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EXTRACTED_CHARS = 24_000;

export interface ExtractedDocument {
  text: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  charCount: number;
  truncated: boolean;
}

export async function extractDocxFromBuffer(buffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Could not find document content inside DOCX archive.');
  }
  const xmlText = await docFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const parserError = xmlDoc.getElementsByTagName('parsererror');
  if (parserError.length > 0) {
    throw new Error('Invalid XML structure inside DOCX file.');
  }

  const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));
  if (paragraphs.length === 0) {
    // Fallback to all w:t nodes
    const textNodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 't'));
    return textNodes.map((n) => n.textContent ?? '').join(' ').trim();
  }

  const lines = paragraphs
    .map((p) => {
      const runs = Array.from(p.getElementsByTagNameNS('*', 't'));
      return runs.map((r) => r.textContent ?? '').join('').trim();
    })
    .filter((line) => line.length > 0);

  return lines.join('\n').trim();
}

export async function extractPdfFromBuffer(buffer: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Configure worker cleanly for Vite browser builds
  if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  }

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= Math.min(pdf.numPages, 15); pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
      .filter((s) => s.trim().length > 0);
    pageTexts.push(strings.join(' '));
  }

  return pageTexts.join('\n\n').trim();
}

export async function extractResumeFile(file: File): Promise<ExtractedDocument> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File exceeds 5 MB limit. Please upload a smaller resume.');
  }

  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();
  let rawText = '';
  let fileType: ExtractedDocument['fileType'] = 'txt';

  if (lowerName.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    fileType = 'docx';
    rawText = await extractDocxFromBuffer(buffer);
  } else if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    fileType = 'pdf';
    rawText = await extractPdfFromBuffer(buffer);
  } else if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || file.type.startsWith('text/')) {
    fileType = 'txt';
    rawText = new TextDecoder('utf-8').decode(buffer);
  } else {
    throw new Error('Unsupported file format. Upload a PDF, DOCX, or TXT resume.');
  }

  const normalized = rawText.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (normalized.length < 25) {
    throw new Error(
      'Could not extract readable text from this file (scanned image PDFs need pasted text).'
    );
  }

  const truncated = normalized.length > MAX_EXTRACTED_CHARS;
  const text = truncated ? normalized.slice(0, MAX_EXTRACTED_CHARS) : normalized;

  return {
    text,
    fileName: file.name,
    fileType,
    charCount: text.length,
    truncated,
  };
}
