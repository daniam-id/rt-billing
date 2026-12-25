import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.DEMO_SEED !== 'true' || !process.env.DEMO_SEED_PASSWORD || process.env.DEMO_SEED_PASSWORD.length < 12) {
    throw new Error('Synthetic seed requires non-production NODE_ENV, DEMO_SEED=true and DEMO_SEED_PASSWORD (at least 12 characters)');
  }
  console.log('Seeding synthetic demo data without updating existing records...');

  // 1. Demo RT
  const existingAdmin = await prisma.user.findUnique({ where: { username: 'demo-admin' } });
  const rt = existingAdmin
    ? await prisma.rt.findUniqueOrThrow({ where: { id: existingAdmin.rtId } })
    : await prisma.rt.upsert({
        where: { id: 'demo-rt' },
        update: {},
        create: { id: 'demo-rt', name: 'RT Demo' },
      });

  // 2. Default admin user
  const adminPassword = await bcrypt.hash(process.env.DEMO_SEED_PASSWORD, 12);
  const admin = await prisma.user.upsert({
    where: { username: 'demo-admin' },
    update: {},
    create: {
      rtId: rt.id,
      username: 'demo-admin',
      passwordHash: adminPassword,
      fullName: 'Synthetic Demo Administrator',
      role: 'admin',
    },
  });
  console.log(`  - Demo user: ${admin.username}`);

  // 3. Bill types
  const billTypes = [
    {
      name: 'Iuran Keamanan',
      chargeType: 'Flat',
      ratePerUnit: 50000,
      unit: null,
      description: 'Iuran bulanan satpam dan keamanan lingkungan',
      isActive: true,
    },
    {
      name: 'Iuran Kebersihan',
      chargeType: 'Flat',
      ratePerUnit: 25000,
      unit: null,
      description: 'Iuran bulanan pengangkutan sampah',
      isActive: true,
    },
    {
      name: 'PDAM',
      chargeType: 'Variable',
      ratePerUnit: 3500,
      unit: 'm3',
      description: 'Tagihan air PDAM (variable, per meter kubik)',
      isActive: true,
    },
  ];

  for (const bt of billTypes) {
    await prisma.billType.upsert({
      where: { rtId_name: { rtId: rt.id, name: bt.name } },
      update: {},
      create: { ...bt, rtId: rt.id },
    });
  }
  console.log(`  - ${billTypes.length} bill types seeded`);

  // 4. Sample households
  const households = [
    { houseNumber: 'SYN-01', headOfFamily: 'Synthetic Household 1', status: 'Active' },
    { houseNumber: 'SYN-02', headOfFamily: 'Synthetic Household 2', status: 'Active' },
    { houseNumber: 'SYN-03', headOfFamily: 'Synthetic Household 3', status: 'Active' },
    { houseNumber: 'SYN-04', headOfFamily: 'Synthetic Household 4', status: 'Active' },
    { houseNumber: 'SYN-05', headOfFamily: 'Synthetic Household 5', status: 'Vacant' },
  ];

  for (const h of households) {
    await prisma.household.upsert({
      where: { rtId_houseNumber: { rtId: rt.id, houseNumber: h.houseNumber } },
      update: {},
      create: { ...h, rtId: rt.id },
    });
  }
  console.log(`  - ${households.length} households seeded`);

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
