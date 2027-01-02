import { tokenStore } from '@/session/token-store';
import { ApiClient } from './client';
import { API_URL } from './config';

export const api = new ApiClient({ baseUrl: API_URL, store: tokenStore });
