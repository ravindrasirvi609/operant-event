import PDFDocument from 'pdfkit';
import { PDFDocument as PdfLibDocument } from 'pdf-lib';
import QRCode from 'qrcode';
import { useFontFor } from './pdf-fonts.util';

export interface InvoicePdfItem {
  description: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
}

export interface InvoicePdfData {
  invoiceNumber: string;
  orderNumber: string;
  issuedAt: Date;
  conferenceName: string;
  billedToName: string;
  billedToEmail: string;
  items: InvoicePdfItem[];
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  currency: string;
}

export interface CertificateTemplatePosition {
  x: number;
  y: number;
}

export type CertificateTemplateFieldPositions = Record<
  string,
  CertificateTemplatePosition
>;

export interface CertificatePdfData {
  certificateNumber: string;
  certificateType: string;
  holderName: string;
  conferenceName: string;
  issuedAt: Date;
  /** The public page that confirms the certificate. Its QR code opens it. */
  verificationUrl: string;
  templateBuffer?: Buffer;
  templateMimeType?: string;
  fieldPositions?: CertificateTemplateFieldPositions;
}

function renderPdf(
  draw: (doc: PDFKit.PDFDocument) => void,
  options: PDFKit.PDFDocumentOptions = { margin: 50 },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(options);
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      draw(doc);
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

export function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return renderPdf((doc) => {
    const write = (text: string, options?: PDFKit.Mixins.TextOptions) =>
      doc.text(text, { ...options, ...useFontFor(doc, text) });

    doc.fontSize(20);
    write('Invoice', { align: 'center' });
    doc.moveDown();

    doc.fontSize(10);
    write(`Invoice Number: ${data.invoiceNumber}`);
    write(`Order Number: ${data.orderNumber}`);
    write(`Issued: ${data.issuedAt.toISOString().slice(0, 10)}`);
    write(`Conference: ${data.conferenceName}`);
    doc.moveDown();

    write(`Billed To: ${data.billedToName}`);
    write(data.billedToEmail);
    doc.moveDown();

    doc.fontSize(11);
    write('Items', { underline: true });
    doc.fontSize(10);

    for (const item of data.items) {
      write(
        `${item.description} x${item.quantity} — ${data.currency} ${item.unitPrice} = ${data.currency} ${item.totalPrice}`,
      );
    }

    doc.moveDown();
    write(`Subtotal: ${data.currency} ${data.subtotal}`);
    write(`Discount: ${data.currency} ${data.discount}`);
    write(`Tax: ${data.currency} ${data.tax}`);

    doc.fontSize(12);
    write(`Total: ${data.currency} ${data.total}`, {
      underline: true,
    });
  });
}

const DEFAULT_TEMPLATE_POSITIONS: CertificateTemplateFieldPositions = {
  participantName: { x: 50, y: 48 },
  conferenceName: { x: 50, y: 62 },
  date: { x: 50, y: 75 },
  certificateNumber: { x: 50, y: 85 },
  qrCode: { x: 90, y: 85 },
};

function isValidPosition(
  position: CertificateTemplatePosition | undefined,
): position is CertificateTemplatePosition {
  return (
    position !== undefined &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    position.x >= 0 &&
    position.x <= 100 &&
    position.y >= 0 &&
    position.y <= 100
  );
}

function getPosition(
  field: string,
  positions: CertificateTemplateFieldPositions,
): CertificateTemplatePosition {
  const savedPosition = positions[field];

  if (isValidPosition(savedPosition)) {
    return savedPosition;
  }

  return DEFAULT_TEMPLATE_POSITIONS[field];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/**
 * Generates a certificate PDF.
 *
 * With a PNG/PDF template:
 *   Uses the uploaded template as the background and overlays fields.
 *
 * Without a template:
 *   Uses the existing default certificate design.
 *
 * Field positions are percentages measured from the top-left corner.
 */
export async function renderCertificatePdf(
  data: CertificatePdfData,
): Promise<Buffer> {
  const hasBuffer = Boolean(data.templateBuffer?.length);
  const hasMimeType = Boolean(data.templateMimeType);

  // A partially configured template must not silently fall back
  // to the default design.
  if (hasBuffer !== hasMimeType) {
    throw new Error(
      'Certificate template configuration is incomplete: both template buffer and MIME type are required.',
    );
  }

  if (!hasBuffer && !hasMimeType) {
    return renderPdf((doc) => {
      const write = (size: number, text: string) =>
        doc
          .fontSize(size)
          .text(text, { align: 'center', ...useFontFor(doc, text) });

      write(24, 'Certificate');
      write(
        14,
        data.certificateType.charAt(0) +
          data.certificateType.slice(1).toLowerCase(),
      );
      doc.moveDown(2);

      write(11, 'This certifies that');
      write(20, data.holderName);
      write(11, `participated in ${data.conferenceName}`);
      doc.moveDown(2);

      write(9, `Certificate Number: ${data.certificateNumber}`);
      write(9, `Issued: ${data.issuedAt.toISOString().slice(0, 10)}`);
      write(9, `Verify at ${data.verificationUrl}`);
    });
  }

  const templateBuffer = data.templateBuffer!;
  const templateMimeType = data.templateMimeType!;

  let pdf: PdfLibDocument;

  if (templateMimeType === 'application/pdf') {
    pdf = await PdfLibDocument.load(templateBuffer);
  } else if (templateMimeType === 'image/png') {
    pdf = await PdfLibDocument.create();

    const image = await pdf.embedPng(templateBuffer);
    const width = 842;
    const height = (width * image.height) / image.width;
    const page = pdf.addPage([width, height]);

    page.drawImage(image, {
      x: 0,
      y: 0,
      width,
      height,
    });
  } else {
    throw new Error(
      `Unsupported certificate template MIME type: ${templateMimeType}. Use PNG or PDF.`,
    );
  }

  const page = pdf.getPages()[0];

  if (!page) {
    throw new Error('The uploaded certificate template has no pages.');
  }

  const { width, height } = page.getSize();

  const positions: CertificateTemplateFieldPositions = {
    ...DEFAULT_TEMPLATE_POSITIONS,
    ...(data.fieldPositions ?? {}),
  };

  const dateText = data.issuedAt.toISOString().slice(0, 10);

  const fields = [
    {
      key: 'participantName',
      value: data.holderName,
      fontSize: 22,
      bold: true,
    },
    {
      key: 'conferenceName',
      value: data.conferenceName,
      fontSize: 12,
      bold: false,
    },
    {
      key: 'date',
      value: dateText,
      fontSize: 12,
      bold: false,
    },
    {
      key: 'certificateNumber',
      value: data.certificateNumber,
      fontSize: 12,
      bold: false,
    },
  ];

  // pdf-lib does not shape Indian scripts, so pdfkit writes the texts on a
  // page of the same size, which is then laid over the template.
  const textPage = await renderPdf(
    (doc) => {
      for (const field of fields) {
        doc.fontSize(field.fontSize);
        const options = useFontFor(doc, field.value, field.bold);
        const naturalWidth = doc.widthOfString(field.value, options);
        const scale = Math.min(1, (width * 0.9) / naturalWidth);
        doc.fontSize(field.fontSize * scale);

        // x/y in the editor represent the centre of the text.
        const textWidth = naturalWidth * scale;
        const textHeight = doc.currentLineHeight();
        const position = getPosition(field.key, positions);
        doc.text(
          field.value,
          clamp(
            (position.x / 100) * width - textWidth / 2,
            0,
            width - textWidth,
          ),
          clamp(
            (position.y / 100) * height - textHeight / 2,
            0,
            Math.max(0, height - textHeight),
          ),
          { ...options, lineBreak: false },
        );
      }
    },
    { size: [width, height], margin: 0 },
  );
  const [texts] = await pdf.embedPdf(textPage);
  page.drawPage(texts);

  const qrPosition = getPosition('qrCode', positions);

  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    type: 'png',
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
  });

  const qrImage = await pdf.embedPng(qrBuffer);
  const qrSize = 72;

  const desiredQrX = (qrPosition.x / 100) * width - qrSize / 2;
  const desiredQrY = height - (qrPosition.y / 100) * height - qrSize / 2;

  page.drawImage(qrImage, {
    x: clamp(desiredQrX, 0, Math.max(0, width - qrSize)),
    y: clamp(desiredQrY, 0, Math.max(0, height - qrSize)),
    width: qrSize,
    height: qrSize,
  });

  return Buffer.from(await pdf.save());
}
