import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '@operant-event/config';
import { ENV } from '../env/env.module';
import { PrismaClient } from '@operant-event/database';

/**
 * A forgotten `include: { user: true }` must never expose a password hash, nor
 * the public programme the address of a speaker.
 */
const OMITTED_FIELDS = {
  user: { passwordHash: true },
  speaker: { email: true },
} as const;

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(ENV) env: Env) {
    super({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
      omit: OMITTED_FIELDS,
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
