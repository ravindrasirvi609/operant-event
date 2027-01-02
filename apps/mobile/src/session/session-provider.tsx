import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { api } from '@/api';
import { forgetData } from '@/api/query-client';
import type { Tokens } from './token-store';

type Status = 'loading' | 'signedIn' | 'signedOut';

interface Session {
  status: Status;
  /** The server ended the session, so the sign-in screen should say why they are back there. */
  expired: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(person: NewPerson): Promise<void>;
  signOut(): Promise<void>;
}

export interface NewPerson {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) {
    throw new Error('useSession needs a SessionProvider above it.');
  }
  return session;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<Status>('loading');
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    api.onSessionEnded = () => {
      void forgetData();
      setExpired(true);
      setStatus('signedOut');
    };
    // An unreadable keychain entry (restored phone, reset lock) means signing in again, not a stuck app.
    api.restore().then(
      (signedIn) => setStatus(signedIn ? 'signedIn' : 'signedOut'),
      () => setStatus('signedOut'),
    );
  }, []);

  async function signIn(email: string, password: string) {
    const { accessToken, refreshToken } = await api.post<Tokens>('auth/login', { body: { email, password } });
    await forgetData();
    await api.start({ accessToken, refreshToken });
    setExpired(false);
    setStatus('signedIn');
  }

  async function signUp(person: NewPerson) {
    await api.post('auth/register', { body: person });
    await signIn(person.email, person.password);
  }

  async function signOut() {
    setStatus('signedOut');
    setExpired(false);
    await Promise.all([api.end(), forgetData()]);
  }

  return <SessionContext value={{ status, expired, signIn, signUp, signOut }}>{children}</SessionContext>;
}
