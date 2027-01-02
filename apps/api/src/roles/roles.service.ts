import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { toPermissionKey } from '../common/permissions/permission-resolver';
import type { CreateRoleDto } from './dto/create-role.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async createRole(organizationId: string, dto: CreateRoleDto) {
    const permissions = await this.prisma.permission.findMany({
      where: {
        OR: dto.permissions.map((key) => {
          const [module, action] = key.split('.');
          return { module, action };
        }),
      },
    });

    const foundKeys = new Set(
      permissions.map((permission) => toPermissionKey(permission)),
    );
    const unknown = dto.permissions.filter((key) => !foundKeys.has(key));
    if (unknown.length > 0) {
      throw new BadRequestException(
        `Unknown permission(s): ${unknown.join(', ')}`,
      );
    }

    const name = dto.name.trim();
    const taken = await this.prisma.role.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        OR: [{ organizationId }, { organizationId: null }],
      },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException(`There is already a role named "${name}".`);
    }

    return this.prisma.role.create({
      data: {
        organizationId,
        name,
        description: dto.description,
        isSystem: false,
        permissions: {
          create: permissions.map((permission) => ({
            permissionId: permission.id,
          })),
        },
      },
    });
  }
}
