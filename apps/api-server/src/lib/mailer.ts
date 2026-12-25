import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

type MailTransport = (mail: Mail) => Promise<void>;

let transport: MailTransport | null = null;
let smtp: Transporter | null = null;

function defaultTransport(mail: Mail): Promise<void> {
  if (!env.SMTP_URL) {
    if (env.NODE_ENV === 'production') {
      console.error('[mail] not configured');
    } else {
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
    console.error('[mail] failed', {
      to: mail.to,
      subject: mail.subject,
      name: error instanceof Error ? error.name : 'UnknownError',
    });
  };
  try {
    void send(mail).catch(logFailure);
  } catch (error) {
    logFailure(error);
  }
}
