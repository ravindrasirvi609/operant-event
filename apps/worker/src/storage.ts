import { createStorageProvider, describeStorage } from '@operant-event/storage';
import { loadEnv } from '@operant-event/config';

const env = loadEnv();

export const storage = createStorageProvider(env);
console.log(`[worker] Files: ${describeStorage(env)}.`);
