import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TEXT_LENGTH = 20000;

function cleanText(text) {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

async function extractPDF(file) {

  const buffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: buffer
  }).promise;

  const pages = [];

  try {

    for (let i = 1; i <= pdf.numPages; i++) {

      const page = await pdf.getPage(i);

      const content = await page.getTextContent();

      const text = content.items
        .map(item => item.str || '')
        .join(' ');

      pages.push(text);
    }

    return pages.join('\n');

  } finally {
    await pdf.destroy();
  }
}

async function extractDOCX(file) {

  const buffer = await file.arrayBuffer();

  const result = await mammoth.extractRawText({
    arrayBuffer: buffer
  });

  return result.value;
}

export const resumeService = {

  async extractText(file) {

    if (!file) {
      throw new Error('No resume selected.');
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new Error('Resume must be smaller than 5 MB.');
    }

    const extension = file.name
      .split('.')
      .pop()
      .toLowerCase();

    let rawText;

    if (extension === 'pdf') {

      rawText = await extractPDF(file);

    } else if (extension === 'docx') {

      rawText = await extractDOCX(file);

    } else {

      throw new Error(
        'Only PDF and DOCX files are supported.'
      );
    }

    const text = cleanText(rawText);

    if (!text) {
      throw new Error(
        'No readable text found. Please upload a text-based resume.'
      );
    }

    return {
      name: file.name,
      type: extension,
      size: file.size,
      text,
      characterCount: text.length,
      wordCount: text.split(/\s+/).length,
      truncated: rawText.replace(/\s+/g, ' ').trim().length
        > MAX_TEXT_LENGTH
    };
  }
};
