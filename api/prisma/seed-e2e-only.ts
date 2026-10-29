import { PrismaClient } from '@prisma/client';
import { seedE2ePersonas } from './seed-e2e-personas';

// Fast re-seed of just the E2E personas and author recipes, used between Maestro flows.
async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedE2ePersonas(prisma, process.env.TERMS_CURRENT_VERSION ?? '1.0.0');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
