
'use client';

type FileDownloadLinkProps = { label: string } & (
  | { fileId: string }
  | { certificateId: string }
  /** The invoice of one's own order. */
  | { invoiceOrderId: string }
);

function downloadPath(props: FileDownloadLinkProps) {
  if ('certificateId' in props) {
    return `certificates/${encodeURIComponent(props.certificateId)}/download`;
  }
  if ('invoiceOrderId' in props) {
    return `orders/${encodeURIComponent(props.invoiceOrderId)}/invoice/download`;
  }
  return `files/${encodeURIComponent(props.fileId)}/download`;
}

export function FileDownloadLink(props: FileDownloadLinkProps) {
  return (
    <a
      href={`/api/proxy/${downloadPath(props)}`}
      className="inline-flex items-center rounded-md border px-3 py-2 text-sm font-medium text-primary hover:bg-accent"
    >
      {props.label}
    </a>
  );
}
