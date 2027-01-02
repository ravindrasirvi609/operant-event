import { connection } from 'next/server';

export interface Company {
  name: string;
  address: string;
  email: string;
}

/** Who runs this website, from the server's settings. Null until all three are filled in. */
export function readCompany(source: Record<string, string | undefined> = process.env): Company | null {
  const [name, address, email] = [source.LEGAL_NAME, source.LEGAL_ADDRESS, source.LEGAL_EMAIL].map((value) =>
    value?.trim(),
  );
  return name && address && email ? { name, address, email } : null;
}

/** Read for every visit, so that a changed setting needs no new build. */
export async function loadCompany(): Promise<Company | null> {
  await connection();
  return readCompany();
}
