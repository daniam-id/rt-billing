import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env';
import { emailSchema, normalizeEmail } from '../lib/identity';
import { sendMail } from '../lib/mailer';
import { prisma } from '../lib/prisma';
import { HttpError } from '../types';
import { STARTER_BILL_TYPES } from './bill-type.service';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

export const rtNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama RT wajib diisi')
  .max(100, 'Nama RT maksimal 100 karakter')
  .refine((value) => !hasControlCharacter(value), 'Nama RT tidak boleh berisi karakter kontrol')
  .refine((value) => !/:\/\/|www\./i.test(value), 'Nama RT tidak boleh berisi tautan');

export const passwordSchema = z
  .string()
  .min(12, 'Password minimal 12 karakter')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password maksimal 72 byte');

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Nama pengurus wajib diisi')
  .max(100, 'Nama pengurus maksimal 100 karakter');

const whatsappSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (value) => value === undefined || value === '' || /^\+?[0-9 ()-]{8,20}$/.test(value),
    'Nomor WhatsApp tidak valid'
  )
  .transform((value) => (value ? value : undefined));

export const registerSchema = z.object({
  name: nameSchema,
  rtName: rtNameSchema,
  email: emailSchema,
  whatsapp: whatsappSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LinkPurpose = 'password' | 'email';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function accountTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // SQLite deferred transactions must acquire the writer lock before reading account state.
    await tx.$executeRaw`UPDATE "User" SET "id" = "id" WHERE 0`;
    return operation(tx);
  }, { maxWait: 10000, timeout: 15000 });
}

function isEmailAddress(value: string): boolean {
  return emailSchema.safeParse(value).success;
}

export async function issueLink(
  tx: Prisma.TransactionClient,
  userId: string,
  purpose: LinkPurpose,
  ttlMs: number,
  newEmail?: string
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);
  const data = {
    tokenHash: hashToken(token),
    newEmail: newEmail ?? null,
    expiresAt,
    createdAt: now,
  };
  await tx.passwordToken.upsert({
    where: { userId_purpose: { userId, purpose } },
    update: data,
    create: { userId, purpose, ...data },
  });
  return `${env.WEB_URL}/buat-password/#token=${token}`;
}

function sendPasswordMail(
  to: string,
  rtName: string,
  url: string,
  ttlMs: number,
  kind: 'register' | 'reset'
): void {
  const subject = kind === 'register'
    ? `Buat password RT-Billing untuk ${rtName}`
    : `Atur ulang password RT-Billing untuk ${rtName}`;
  const intro = kind === 'register'
    ? `Terima kasih telah mendaftarkan ${rtName} di RT-Billing.`
    : `Kami menerima permintaan untuk mengatur ulang password akun RT-Billing untuk ${rtName}.`;
  sendMail({
    to,
    subject,
    text: [
      intro,
      '',
      'Buka link berikut untuk membuat password:',
      url,
      '',
      `Link berlaku ${ttlMs / HOUR_MS} jam. Jika Anda tidak merasa meminta ini, abaikan email ini.`,
    ].join('\n'),
  });
}

function sendEmailChangeLinkMail(to: string, rtName: string, url: string): void {
  sendMail({
    to,
    subject: `Verifikasi email baru RT-Billing untuk ${rtName}`,
    text: [
      `Kami menerima permintaan untuk mengganti email akun RT-Billing untuk ${rtName} menjadi alamat ini.`,
      '',
      'Buka link berikut untuk membuat password baru dan menyelesaikan perubahan email:',
      url,
      '',
      `Link berlaku ${DAY_MS / HOUR_MS} jam. Jika Anda tidak merasa meminta ini, abaikan email ini.`,
    ].join('\n'),
  });
}

function sendEmailChangeRequestNotice(to: string, rtName: string): void {
  sendMail({
    to,
    subject: `Permintaan ganti email RT-Billing untuk ${rtName}`,
    text: [
      `Kami menerima permintaan untuk mengganti email akun RT-Billing untuk ${rtName} ke alamat lain.`,
      '',
      'Email ini tetap berlaku sampai perubahan selesai. Jika Anda tidak merasa meminta ini, batalkan permintaan dengan menggunakan fitur lupa password di halaman masuk.',
    ].join('\n'),
  });
}

function sendEmailTakenNotice(to: string, rtName: string): void {
  sendMail({
    to,
    subject: 'Pemberitahuan ganti email RT-Billing',
    text: [
      `Seseorang mencoba mengganti email akun RT-Billing untuk ${rtName} ke alamat ini, tetapi alamat ini sudah terdaftar di RT-Billing.`,
      '',
      'Tidak ada perubahan yang dilakukan pada akun mana pun. Jika ini Anda, gunakan fitur lupa password untuk masuk ke akun yang memakai alamat ini.',
    ].join('\n'),
  });
}

function sendEmailChangedNotice(to: string, rtName: string, newEmail: string): void {
  sendMail({
    to,
    subject: `Email RT-Billing untuk ${rtName} telah diganti`,
    text: [
      `Email akun RT-Billing untuk ${rtName} telah diganti menjadi ${newEmail}.`,
      '',
      'Semua sesi lama telah diakhiri. Jika Anda tidak merasa melakukan ini, segera hubungi operator.',
    ].join('\n'),
  });
}

async function createRegistration(input: RegisterInput): Promise<void> {
  const url = await prisma.$transaction(async (tx) => {
    const rt = await tx.rt.create({
      data: { name: input.rtName, whatsapp: input.whatsapp ?? null },
    });
    const user = await tx.user.create({
      data: {
        rtId: rt.id,
        username: input.email,
        fullName: input.name,
        passwordHash: null,
      },
    });
    await tx.billType.createMany({
      data: STARTER_BILL_TYPES.map((type) => ({
        rtId: rt.id,
        name: type.name,
        chargeType: type.chargeType,
        ratePerUnit: type.ratePerUnit,
        unit: type.unit,
        isActive: type.isActive,
      })),
    });
    return issueLink(tx, user.id, 'password', DAY_MS);
  });
  sendPasswordMail(input.email, input.rtName, url, DAY_MS, 'register');
}

export async function handleExistingRegistration(
  user: Prisma.UserGetPayload<{ include: { rt: true } }>,
  input: RegisterInput
): Promise<void> {
  const outcome = await accountTransaction(async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: user.id },
      include: { rt: true },
    });
    if (!current) return null;
    if (current.passwordHash === null) {
      await tx.user.update({ where: { id: current.id }, data: { fullName: input.name } });
      await tx.rt.update({
        where: { id: current.rtId },
        data: { name: input.rtName, whatsapp: input.whatsapp ?? null },
      });
      const url = await issueLink(tx, current.id, 'password', DAY_MS);
      return { username: current.username, rtName: input.rtName, url, ttlMs: DAY_MS, kind: 'register' as const };
    }
    const url = await issueLink(tx, current.id, 'password', HOUR_MS);
    return { username: current.username, rtName: current.rt.name, url, ttlMs: HOUR_MS, kind: 'reset' as const };
  });
  if (!outcome) return;
  sendPasswordMail(outcome.username, outcome.rtName, outcome.url, outcome.ttlMs, outcome.kind);
}

export async function register(input: RegisterInput): Promise<void> {
  const parsed = registerSchema.parse(input);
  const existing = await prisma.user.findUnique({
    where: { username: parsed.email },
    include: { rt: true },
  });
  if (existing) {
    await handleExistingRegistration(existing, parsed);
    return;
  }
  try {
    await createRegistration(parsed);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await prisma.user.findUnique({
        where: { username: parsed.email },
        include: { rt: true },
      });
      if (raced) {
        await handleExistingRegistration(raced, parsed);
        return;
      }
    }
    throw error;
  }
}

export async function requestPasswordLink(email: string): Promise<void> {
  const username = normalizeEmail(email);
  const user = await prisma.user.findUnique({
    where: { username },
    include: { rt: true },
  });
  if (!user) return;
  const ttlMs = user.passwordHash === null ? DAY_MS : HOUR_MS;
  const url = await prisma.$transaction((tx) => issueLink(tx, user.id, 'password', ttlMs));
  sendPasswordMail(user.username, user.rt.name, url, ttlMs, user.passwordHash === null ? 'register' : 'reset');
}

export async function inspectLink(
  token: string
): Promise<{ rtName: string; email: string; purpose: LinkPurpose }> {
  const record = await prisma.passwordToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { rt: true } } },
  });
  if (!record || record.expiresAt.getTime() <= Date.now()) {
    throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
  }
  if (record.purpose === 'email' && !record.newEmail) {
    throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
  }
  if (record.purpose === 'email' && record.newEmail) {
    const taken = await prisma.user.findUnique({ where: { username: record.newEmail } });
    if (taken && taken.id !== record.userId) {
      throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
    }
  }
  return {
    rtName: record.user.rt.name,
    email: record.newEmail ?? record.user.username,
    purpose: record.purpose as LinkPurpose,
  };
}

export async function requestEmailChange(
  userId: string,
  newEmail: string,
  password: string
): Promise<void> {
  const parsedEmail = emailSchema.parse(newEmail);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { rt: true },
  });
  if (!user || !user.passwordHash) {
    throw new HttpError(400, 'Password sekarang salah');
  }
  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new HttpError(400, 'Password sekarang salah');
  }
  if (parsedEmail === normalizeEmail(user.username)) {
    throw new HttpError(400, 'Email baru sama dengan email sekarang');
  }
  const oldEmail = isEmailAddress(user.username) ? user.username : null;
  const taken = await prisma.user.findUnique({ where: { username: parsedEmail } });
  if (taken) {
    sendEmailTakenNotice(parsedEmail, user.rt.name);
    if (oldEmail) sendEmailChangeRequestNotice(oldEmail, user.rt.name);
    return;
  }
  const url = await prisma.$transaction((tx) =>
    issueLink(tx, user.id, 'email', DAY_MS, parsedEmail)
  );
  sendEmailChangeLinkMail(parsedEmail, user.rt.name, url);
  if (oldEmail) sendEmailChangeRequestNotice(oldEmail, user.rt.name);
}

export async function setPassword(token: string, password: string): Promise<void> {
  const parsed = passwordSchema.parse(password);
  const passwordHash = await bcrypt.hash(parsed, 12);
  const tokenHash = hashToken(token);
  const completed = await accountTransaction(async (tx) => {
    const record = await tx.passwordToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { rt: true } } },
    });
    if (!record || (record.purpose !== 'password' && record.purpose !== 'email')) {
      throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
    }
    if (record.purpose === 'email' && !record.newEmail) {
      throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
    }
    const deleted = await tx.passwordToken.deleteMany({
      where: { tokenHash, expiresAt: { gt: new Date() } },
    });
    if (deleted.count !== 1) {
      throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
    }
    const oldUsername = record.user.username;
    const rtName = record.user.rt.name;
    try {
      await tx.user.update({
        where: { id: record.userId },
        data: record.purpose === 'email'
          ? { username: record.newEmail!, passwordHash, sessionVersion: { increment: 1 } }
          : { passwordHash, sessionVersion: { increment: 1 } },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HttpError(400, 'Link tidak berlaku atau sudah dipakai');
      }
      throw error;
    }
    await tx.passwordToken.deleteMany({ where: { userId: record.userId } });
    return record.purpose === 'email'
      ? { oldUsername, rtName, newEmail: record.newEmail! }
      : null;
  });
  if (completed && isEmailAddress(completed.oldUsername)) {
    sendEmailChangedNotice(completed.oldUsername, completed.rtName, completed.newEmail);
  }
}
