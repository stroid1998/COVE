import { PrismaClient, Prisma } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

export const prisma = global.prismaGlobal || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
});

if (process.env.NODE_ENV !== 'production') {
  global.prismaGlobal = prisma;
}

/**
 * Executes a transactional database operation with strict PostgreSQL Row-Level Security (RLS)
 * tenant context bound to 'app.current_user_id'.
 */
export async function withTenantContext<T>(
  userId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const escapedUserId = userId.replace(/'/g, "''");
    await tx.$executeRawUnsafe(`SET LOCAL app.current_user_id = '${escapedUserId}';`);
    return fn(tx);
  });
}

export default prisma;
