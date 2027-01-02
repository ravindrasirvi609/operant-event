import { contentDisposition } from './content-disposition.util';

describe('contentDisposition', () => {
  it.each([
    [
      'receipt.pdf',
      `attachment; filename="receipt.pdf"; filename*=UTF-8''receipt.pdf`,
    ],
    [
      'रसीद "1".pdf',
      `attachment; filename="____ _1_.pdf"; filename*=UTF-8''%E0%A4%B0%E0%A4%B8%E0%A5%80%E0%A4%A6%20%221%22.pdf`,
    ],
    [
      "a\r\nSet-Cookie: b'.pdf",
      `attachment; filename="a__Set-Cookie: b'.pdf"; filename*=UTF-8''a%0D%0ASet-Cookie%3A%20b%27.pdf`,
    ],
  ])('writes %j as a valid header', (fileName, header) => {
    expect(contentDisposition('attachment', fileName)).toBe(header);
  });
});
