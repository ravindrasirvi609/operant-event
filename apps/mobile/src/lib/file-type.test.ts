import { fileTypeOf, safeFileName } from './file-type';

it('tells files apart by what is in them', () => {
  expect(fileTypeOf(new TextEncoder().encode('%PDF-1.7'))?.extension).toBe('pdf');
  expect(fileTypeOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mimeType).toBe('image/jpeg');
  expect(fileTypeOf(new Uint8Array([]))).toBeUndefined();
});

it('makes names safe to save', () => {
  expect(safeFileName('../INV/2027: 1')).toBe('.. INV 2027 1');
  expect(safeFileName('प्रमाणपत्र')).not.toBe('file');
  expect(safeFileName('///')).toBe('file');
});
