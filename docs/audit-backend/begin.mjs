// Kapan transaksi Prisma memegang kunci tulis? Pengintip harus proses lain: kunci POSIX tidak terlihat dalam satu proses.
import { freshDb } from './lib.mjs';
import { execFileSync } from 'node:child_process';
const { file, db } = freshDb('begin');
const code = `const {DatabaseSync}=require('node:sqlite');const o=new DatabaseSync(${JSON.stringify(file)});try{o.exec('BEGIN IMMEDIATE');console.log('bebas')}catch(e){console.log(e.message)}`;
const tryLock = () => execFileSync(process.execPath, ['--no-warnings', '-e', code]).toString().trim();
await db.$transaction(async (tx) => {
  console.log('setelah BEGIN saja :', tryLock());
  await tx.billRecord.count();
  console.log('setelah SELECT     :', tryLock());
  await tx.$executeRaw`UPDATE "BillRecord" SET "id" = "id" WHERE 0`;
  console.log('setelah UPDATE 0   :', tryLock());
});
await db.$disconnect();
