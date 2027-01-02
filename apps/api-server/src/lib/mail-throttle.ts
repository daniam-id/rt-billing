import { normalizeEmail } from './identity';

export interface MailThrottleOptions {
  limit?: number;
  windowMs?: number;
  maxRecipients?: number;
  now?: () => number;
}

export interface MailThrottle {
  tryConsume(recipient: string): boolean;
  reset(): void;
}

const DEFAULT_LIMIT = 3;
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_TRACKED_RECIPIENTS = 10000;

export function createMailThrottle(options: MailThrottleOptions = {}): MailThrottle {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? ONE_HOUR_MS;
  const maxRecipients = Math.max(1, options.maxRecipients ?? MAX_TRACKED_RECIPIENTS);
  const now = options.now ?? Date.now;
  const attempts = new Map<string, number[]>();

  function setAttempts(key: string, timestamps: number[]): void {
    attempts.delete(key);
    attempts.set(key, timestamps);
  }

  function pruneExpired(timestamp: number): void {
    const cutoff = timestamp - windowMs;
    for (const [key, timestamps] of attempts) {
      if (timestamps.every((entry) => entry <= cutoff)) attempts.delete(key);
    }
  }

  return {
    tryConsume(recipient: string): boolean {
      const key = normalizeEmail(recipient);
      const timestamp = now();
      const cutoff = timestamp - windowMs;
      const existing = attempts.get(key);
      const recent = (existing ?? []).filter((entry) => entry > cutoff);
      if (recent.length >= limit) {
        setAttempts(key, recent);
        return false;
      }
      if (!existing && attempts.size >= maxRecipients) {
        pruneExpired(timestamp);
        if (attempts.size >= maxRecipients) {
          const oldest = attempts.keys().next().value;
          if (oldest !== undefined) attempts.delete(oldest);
        }
      }
      recent.push(timestamp);
      setAttempts(key, recent);
      return true;
    },
    reset(): void {
      attempts.clear();
    },
  };
}

let throttle = createMailThrottle();

export function configureMailThrottle(options: MailThrottleOptions = {}): MailThrottle {
  throttle = createMailThrottle(options);
  return throttle;
}

export function resetMailThrottle(): void {
  throttle = createMailThrottle();
}

export function tryConsumeMailQuota(recipient: string): boolean {
  return throttle.tryConsume(recipient);
}
