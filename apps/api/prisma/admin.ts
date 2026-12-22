import { Prisma, PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function provisionAdministrator() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Provide the email of a registered customer account.');

  await prisma.$transaction(async (transaction) => {
    const account = await transaction.user.findUnique({ where: { email, demoExpiresAt: null } });
    if (!account?.active) throw new Error('Use a registered account with active access.');
    if (account.role === Role.ADMIN) return;
    if (account.role !== Role.CUSTOMER) throw new Error('Use a customer account.');

    await transaction.user.update({ where: { id: account.id }, data: { role: Role.ADMIN } });
    await transaction.session.deleteMany({ where: { userId: account.id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  console.log('Administrator access is ready. Sign in again to use it.');
}

void provisionAdministrator().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Administrator provisioning failed.');
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
