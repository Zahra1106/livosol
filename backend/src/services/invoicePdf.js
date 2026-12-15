/**
 * Invoice PDF generator (pdf-lib).
 * - If src/templates/invoice-template.png exists, it is used as the page background (your real template).
 * - Otherwise a matching LivoSol-style template is drawn in code (works out of the box).
 * - Optional logo: src/templates/logo.png
 * All coordinates are in "template pixels" (952 x 1220) and scaled to the page.
 */
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const TPL = path.join(__dirname, '../templates/invoice-template.png');
const LOGO = path.join(__dirname, '../templates/logo.png');
const TW = 952, TH = 1220, S = 0.6, W = TW * S, H = TH * S;
const RED = rgb(0.545, 0, 0), BLACK = rgb(0.1, 0.1, 0.1), GREY = rgb(0.93, 0.93, 0.93), WHITE = rgb(1, 1, 1);
const COLS = [55, 212, 375, 540, 648, 770, 895];
const ROWS = [588, 647, 708, 769, 831, 892];
const LOADS_PER_PAGE = 4;

const money = (n) => '$' + String(Math.round(Number(n || 0) * 100) / 100);
const fmtDate = (d) => {
  const x = new Date(d);
  return `${String(x.getUTCMonth() + 1).padStart(2, '0')}/${String(x.getUTCDate()).padStart(2, '0')}/${x.getUTCFullYear()}`;
};

async function generateInvoicePdf(inv) {
  const pdf = await PDFDocument.create();
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const tplImg = fs.existsSync(TPL) ? await pdf.embedPng(fs.readFileSync(TPL)) : null;
  const logoImg = fs.existsSync(LOGO) ? await pdf.embedPng(fs.readFileSync(LOGO)) : null;

  const X = (x) => x * S;
  const Y = (y) => H - y * S;

  const text = (page, t, x, y, { size = 11, font = bold, color = BLACK, align = 'left', maxW } = {}) => {
    t = String(t ?? '');
    let sz = size * S; // size is in template pixels
    if (maxW) while (font.widthOfTextAtSize(t, sz) > maxW * S && sz > 4) sz -= 0.25;
    const w = font.widthOfTextAtSize(t, sz);
    const px = align === 'center' ? X(x) - w / 2 : align === 'right' ? X(x) - w : X(x);
    page.drawText(t, { x: px, y: Y(y) - sz * 0.35, size: sz, font, color });
  };
  const rect = (page, x1, y1, x2, y2, o = {}) =>
    page.drawRectangle({ x: X(x1), y: Y(y2), width: X(x2 - x1), height: (y2 - y1) * S, ...o });
  const line = (page, x1, y1, x2, y2, t = 1.2) =>
    page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: t, color: BLACK });

  function drawTemplate(page) {
    if (tplImg) { page.drawImage(tplImg, { x: 0, y: 0, width: W, height: H }); return; }
    rect(page, 0, 0, TW, TH, { color: rgb(0.985, 0.985, 0.985) });
    rect(page, 0, 307, 560, 348, { color: RED });
    rect(page, 585, 281, TW, 320, { color: RED });
    rect(page, 0, 1190, 340, 1220, { color: RED });
    rect(page, 375, 1205, TW, 1220, { color: RED });
    if (logoImg) page.drawImage(logoImg, { x: X(55), y: Y(210), width: X(150), height: 150 * S * (logoImg.height / logoImg.width) });
    text(page, 'LivoSol LLC', 57, 243, { size: 40 });
    text(page, 'INVOICE', 612, 95, { size: 66, color: RED });
    [['Invoice #', 160], ['Date', 197], ['Due Date', 234]].forEach(([l, y]) => {
      text(page, l, 615, y, { size: 24, font: reg });
      line(page, 740, y + 13, 896, y + 13, 1);
    });
    text(page, 'Bill To', 57, 390, { size: 26 });
    ['Company Name', 'Address', 'Contact'].forEach((l, i) => text(page, l, 57, 424 + i * 33, { size: 25, font: reg }));
    text(page, 'Load Details', 57, 560, { size: 26 });
    rect(page, COLS[0], ROWS[0], COLS[6], ROWS[1], { color: GREY });
    ['Load #', 'Origin', 'Destination', 'Rate', 'Fee (%)', 'Amount'].forEach((h, i) =>
      text(page, h, (COLS[i] + COLS[i + 1]) / 2, ROWS[0] + 28, { size: 22, align: 'center' }));
    ROWS.forEach((y) => line(page, COLS[0], y, COLS[6], y));
    COLS.forEach((x) => line(page, x, ROWS[0], x, ROWS[5]));
    // summary
    [['Subtotal', 893, 936], ['Dispatch Due', 937, 979]].forEach(([l, a, b]) => {
      rect(page, 540, a, 895, b, { borderColor: BLACK, borderWidth: 1.2 });
      line(page, 770, a, 770, b);
      text(page, l, 755, (a + b) / 2, { size: 22, font: reg, align: 'right' });
    });
    rect(page, 540, 979, 895, 1038, { color: RED });
    text(page, 'Total Due', 665, 1008, { size: 32, color: WHITE, align: 'center' });
    text(page, 'Payment Instructions', 57, 1000, { size: 26 });
    text(page, 'LivoSol LLC', 896, 1128, { size: 20, align: 'right' });
    text(page, 'Contact number: +1 321-308-9338', 896, 1152, { size: 20, font: reg, align: 'right' });
    text(page, 'Email: info@livosol.com', 896, 1176, { size: 20, font: reg, align: 'right' });
    text(page, 'www.livosol.com', 896, 1200, { size: 20, font: reg, align: 'right' });
  }

  // wrap long text in a cell into max 2 lines
  function cellText(page, t, cx, cy, maxW) {
    t = String(t ?? '');
    const sz = 20 * S;
    if (bold.widthOfTextAtSize(t, sz) <= maxW * S) return text(page, t, cx, cy, { size: 20, align: 'center' });
    const words = t.split(' ');
    let l1 = '';
    while (words.length && bold.widthOfTextAtSize((l1 + ' ' + words[0]).trim(), sz) <= maxW * S) l1 = (l1 + ' ' + words.shift()).trim();
    text(page, l1, cx, cy - 13, { size: 19, align: 'center', maxW });
    text(page, words.join(' '), cx, cy + 13, { size: 19, align: 'center', maxW });
  }

  const chunks = [];
  for (let i = 0; i < inv.lines.length; i += LOADS_PER_PAGE) chunks.push(inv.lines.slice(i, i + LOADS_PER_PAGE));
  if (!chunks.length) chunks.push([]);

  chunks.forEach((chunk) => {
    const page = pdf.addPage([W, H]);
    drawTemplate(page); // each extra page = a fresh copy of the empty template
    text(page, inv.invoiceNumber, 752, 157, { size: 22, maxW: 140 });
    text(page, fmtDate(inv.issueDate), 752, 194, { size: 22 });
    text(page, fmtDate(inv.dueDate), 752, 231, { size: 22 });

    const billTo = [inv.truckerName, inv.companyName, inv.address, inv.phone];
    text(page, billTo[0], 296, 398, { size: 22, maxW: 600 });
    text(page, billTo[1], 296, 421, { size: 22, maxW: 600 });
    const addr = String(billTo[2] || '');
    const mid = addr.length > 34 ? addr.lastIndexOf(' ', 34) : -1;
    if (mid > 0) {
      text(page, addr.slice(0, mid), 296, 444, { size: 22, maxW: 600 });
      text(page, addr.slice(mid + 1), 296, 467, { size: 22, maxW: 600 });
    } else text(page, addr, 296, 450, { size: 22, maxW: 600 });
    text(page, billTo[3], 296, 491, { size: 22 });

    chunk.forEach((l, i) => {
      const cy = (ROWS[i + 1] + ROWS[i + 2]) / 2;
      const c = (k) => (COLS[k] + COLS[k + 1]) / 2;
      cellText(page, l.loadNumber, c(0), cy, 150);
      cellText(page, l.origin, c(1), cy, 155);
      cellText(page, l.destination, c(2), cy, 160);
      text(page, money(l.amount), c(3), cy, { size: 22, align: 'center', maxW: 100 });
      text(page, `${l.percentage}%`, c(4), cy, { size: 22, align: 'center' });
      text(page, money(l.fee), c(5), cy, { size: 22, align: 'center', maxW: 115 });
    });

    if (inv.showSummary) {
      text(page, money(inv.subtotal), 832, 915, { size: 22, align: 'center' });
      text(page, money(inv.dispatchDue), 832, 958, { size: 22, align: 'center' });
    }
    text(page, money(inv.total), 830, 1008, { size: 34, color: WHITE, align: 'center' });
    text(page, 'You can pay using your debit/credit card', 51, 1037, { size: 21 });
    text(page, 'via the link mentioned in the email.', 51, 1063, { size: 21 });
  });

  return { bytes: await pdf.save(), pages: chunks.length };
}

module.exports = { generateInvoicePdf, LOADS_PER_PAGE };
