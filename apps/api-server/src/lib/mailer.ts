import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  purpose?: string;
  userId?: string;
}

type MailTransport = (mail: Mail) => Promise<void>;

export const MAIL_DISABLED_MESSAGE = 'Layanan email belum dikonfigurasi. Hubungi pengurus RT.';

let transport: MailTransport | null = null;
let smtp: Transporter | null = null;

export function isMailDisabled(): boolean {
  return env.NODE_ENV === 'production' && !env.SMTP_URL;
}

export function logMailConfigurationWarning(): void {
  if (isMailDisabled()) {
    console.warn('[mail] disabled: SMTP_URL not set; email-dependent features are disabled');
  }
}

export function defaultTransport(mail: Mail): Promise<void> {
  if (!env.SMTP_URL) {
    if (env.NODE_ENV === 'production') {
      return Promise.reject(Object.assign(new Error('SMTP is not configured'), { code: 'MAIL_DISABLED' }));
    }
    if (env.NODE_ENV === 'development') {
      console.log(`[mail] to=${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`);
    }
    return Promise.resolve();
  }
  smtp ??= nodemailer.createTransport(env.SMTP_URL);
  return smtp
    .sendMail({ from: env.MAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text })
    .then(() => undefined);
}

export function setMailTransport(send: MailTransport): void {
  transport = send;
}

export function sendMail(mail: Mail): void {
  const send = transport ?? defaultTransport;
  const logFailure = (error: unknown) => {
    const code = typeof error === 'object' && error !== null && 'code' in error &&
      typeof (error as { code?: unknown }).code === 'string' ? (error as { code: string }).code : undefined;
    console.error('[mail] failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
      ...(code ? { code } : {}),
      ...(mail.purpose ? { purpose: mail.purpose } : {}),
      ...(mail.userId ? { userId: mail.userId } : {}),
    });
  };
  try {
    void send(mail).catch(logFailure);
  } catch (error) {
    logFailure(error);
  }
}
