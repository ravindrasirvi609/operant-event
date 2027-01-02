'use client';

import { use } from 'react';
import { PublicVerificationCard } from '@/components/certificates/public-verification-card';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useVerifyCertificate } from '@/hooks/use-certificates';

export default function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const verificationQuery = useVerifyCertificate(code);

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      {verificationQuery.isError ? (
        <div className="max-w-sm space-y-2 text-center">
          <h1 className="text-xl font-semibold">Certificate not found</h1>
          <p className="text-sm text-muted-foreground">
            The code may be mistyped, or the certificate has not been issued yet.
          </p>
        </div>
      ) : (
        <AsyncBoundary query={verificationQuery}>
          {(verification) => <PublicVerificationCard verification={verification} />}
        </AsyncBoundary>
      )}
    </div>
  );
}
