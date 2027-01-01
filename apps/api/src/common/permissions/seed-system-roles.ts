import type { PrismaClient } from '@operant-event/database';
import { PERMISSION_CATALOGUE, SYSTEM_ROLES } from './permissions.catalogue';

/**
 * Writes the permission catalogue and built-in roles, and brings the grants of
 * existing built-in roles in line with them. Safe to run again.
 *
 * Built-in roles have no organization, and Postgres treats two NULLs as
 * different in a unique index, so they are looked up rather than upserted.
 */
export async function seedSystemRoles(prisma: PrismaClient): Promise<void> {
  const permissionIds = new Map<string, string>();
  for (const permission of PERMISSION_CATALOGUE) {
    const { id } = await prisma.permission.upsert({
      where: { module_action: permission },
      update: {},
      create: permission,
    });
    permissionIds.set(`${permission.module}.${permission.action}`, id);
  }

  for (const { name, description, permissions } of SYSTEM_ROLES) {
    const role =
      (await prisma.role.findFirst({ where: { organizationId: null, name } })) ??
      (await prisma.role.create({
        data: { organizationId: null, name, description, isSystem: true },
      }));
    const granted = permissions.map((key) => {
      const id = permissionIds.get(key);
      if (!id) {
        throw new Error(
          `Permission "${key}" of role "${name}" is not in the catalogue.`,
        );
      }
      return id;
    });
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({
        where: { roleId: role.id, permissionId: { notIn: granted } },
      }),
      prisma.rolePermission.createMany({
        data: granted.map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      }),
    ]);
  }
}
