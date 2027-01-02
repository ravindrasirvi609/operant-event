export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

interface FileType {
  mimeType: string;
  extension: string;
  /** Apple's name for the type. */
  uti: string;
}

const TYPES: { starts: number[]; type: FileType }[] = [
  {
    starts: [0x25, 0x50, 0x44, 0x46],
    type: { mimeType: 'application/pdf', extension: 'pdf', uti: 'com.adobe.pdf' },
  },
  { starts: [0x89, 0x50, 0x4e, 0x47], type: { mimeType: 'image/png', extension: 'png', uti: 'public.png' } },
  { starts: [0xff, 0xd8, 0xff], type: { mimeType: 'image/jpeg', extension: 'jpg', uti: 'public.jpeg' } },
];

/** What a downloaded file really is, whatever it is called. */
export function fileTypeOf(bytes: Uint8Array): FileType | undefined {
  return TYPES.find(({ starts }) => starts.every((byte, index) => bytes[index] === byte))?.type;
}

/** Turns a label into a file name that every phone accepts. */
export const safeFileName = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}._ -]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'file';
