import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { translate } from '../i18n/index.js';

// PDF's own fonts have no Bangla letters and no ৳, and a name can be in Bangla on an English page.
// Hind Siliguri (SIL Open Font License) has both scripts.
const require = createRequire(import.meta.url);
const font = (weight) =>
  require.resolve(`@expo-google-fonts/hind-siliguri/${weight}/HindSiliguri_${weight}.ttf`);
const REGULAR = font('400Regular');
const BOLD = font('600SemiBold');

const TEAL = '#0b7285';
const INK = '#14242b';
const MUTED = '#5b6b72';
const LINE = '#d9d5ca';
const MARGIN = 56;

/** An A4 page with UrbanNest's name on top, and the few building blocks our documents need. */
export const createPdf = ({ language, title: heading }) => {
  const title = translate(language, heading);
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    lang: language,
    info: { Title: title, Author: 'UrbanNest', Creator: 'UrbanNest' },
  });
  const width = doc.page.width - 2 * MARGIN;
  const say = (text, params) => translate(language, text, params);
  const style = (path, size, colour) => doc.font(path).fontSize(size).fillColor(colour);

  const page = {
    doc,
    say,
    heading: (text) => {
      if (doc.y > doc.page.height - 170) doc.addPage();
      doc.moveDown(0.9);
      style(BOLD, 13, INK).text(text, MARGIN);
      doc.moveDown(0.25);
    },
    paragraph: (text, { muted = false } = {}) => {
      style(REGULAR, muted ? 9.5 : 11, muted ? MUTED : INK).text(text, MARGIN, undefined, {
        width,
        lineGap: 2,
      });
      doc.moveDown(0.4);
    },
    /** Pairs of a label and a value, one per line. */
    rows: (pairs) => {
      for (const [label, value] of pairs.filter(([, text]) => text)) {
        if (doc.y > doc.page.height - 100) doc.addPage();
        const top = doc.y;
        style(REGULAR, 10.5, MUTED).text(label, MARGIN, top, { width: 150 });
        const afterLabel = doc.y;
        style(REGULAR, 11, INK).text(value, MARGIN + 165, top, { width: width - 165 });
        doc.y = Math.max(afterLabel, doc.y) + 4;
        doc
          .moveTo(MARGIN, doc.y - 1)
          .lineTo(MARGIN + width, doc.y - 1)
          .lineWidth(0.5)
          .strokeColor(LINE)
          .stroke();
        doc.y += 3;
      }
    },
    /** Two lines to sign on, side by side. */
    signatures: (labels) => {
      if (doc.y > doc.page.height - 190) doc.addPage();
      const top = doc.y + 52;
      const gap = 40;
      const each = (width - gap) / 2;
      labels.forEach((label, index) => {
        const left = MARGIN + index * (each + gap);
        doc
          .moveTo(left, top)
          .lineTo(left + each, top)
          .lineWidth(0.7)
          .strokeColor(MUTED)
          .stroke();
        style(REGULAR, 9.5, MUTED).text(label, left, top + 5, { width: each });
      });
      doc.moveDown(1.5);
    },
    /** Send it to the browser as a file. */
    send: (res, fileName) => {
      const { start, count } = doc.bufferedPageRange();
      for (let number = start; number < start + count; number += 1) {
        doc.switchToPage(number);
        // Below the margin, where text would otherwise start a new page
        doc.page.margins.bottom = 0;
        style(REGULAR, 8.5, MUTED).text(
          say('Page {page} of {pages}', { page: number + 1, pages: count }),
          MARGIN,
          doc.page.height - 38,
          { width, align: 'right', lineBreak: false }
        );
      }
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'private, no-store',
      });
      doc.pipe(res);
      doc.end();
    },
  };

  style(BOLD, 12, TEAL).text('UrbanNest', MARGIN, MARGIN);
  style(BOLD, 21, INK).text(title, MARGIN, doc.y + 4, { width });
  doc.moveDown(0.5);
  return page;
};
