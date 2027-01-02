'use client';

import { useEffect, useRef, useState } from 'react';

/** Width by height of the page, which the box around it must have: the markers are percentages of the page. */
type OnSize = (ratio: number) => void;

interface TemplatePreviewProps {
  url: string;
  isPdf: boolean;
  onSize: OnSize;
}

/** The page the certificate is printed on, filling the box it is in. */
export function TemplatePreview({ url, isPdf, onSize }: TemplatePreviewProps) {
  return isPdf ? (
    <PdfPage key={url} url={url} onSize={onSize} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- A file of this browser, which next/image cannot load.
    <img
      src={url}
      alt="Certificate template preview"
      className="pointer-events-none absolute inset-0 size-full"
      onLoad={({ currentTarget }) => onSize(currentTarget.naturalWidth / currentTarget.naturalHeight)}
    />
  );
}

/** Not an iframe: the browser's own viewer adds bars and margins, and the markers would miss the page. */
function PdfPage({ url, onSize }: { url: string; onSize: OnSize }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    let close: (() => Promise<void>) | undefined;

    async function draw() {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      const loading = pdfjs.getDocument({ url });
      close = () => loading.destroy();
      const page = await (await loading.promise).getPage(1);
      const canvas = canvasRef.current;
      if (!isCurrent || !canvas) {
        return;
      }
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1600 / size.width });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      onSize(size.width / size.height);
      await page.render({ canvas, viewport }).promise;
    }

    draw().catch(() => {
      if (isCurrent) {
        setFailed(true);
      }
    });
    return () => {
      isCurrent = false;
      void close?.();
    };
  }, [url, onSize]);

  return failed ? (
    <p role="alert" className="absolute inset-0 p-4 text-sm text-destructive">
      This PDF cannot be shown. Save it again from the program it was made with, or upload a PNG.
    </p>
  ) : (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Certificate template preview"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
