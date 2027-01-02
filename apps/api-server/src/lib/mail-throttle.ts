import { normalizeEmail } from './identity';

export interface MailThrottleOptions {
  limit?: number;
  windowMs?: number;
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
  const now = options.now ?? Date.now;
  const attempts = new Map<string, number[]>();

  function prune(timestamp: number): void {
    if (attempts.size <= MAX_TRACKED_RECIPIENTS) return;
    for (const [key, timestamps] of attempts) {
      if (timestamps.every((entry) => entry <= timestamp - windowMs)) attempts.delete(key);
    }
  }

  return {
    tryConsume(recipient: string): boolean {
      const key = normalizeEmail(recipient);
      const timestamp = now();
      const cutoff = timestamp - windowMs;
      const recent = (attempts.get(key) ?? []).filter((entry) => entry > cutoff);
      if (recent.length >= limit) {
        attempts.set(key, recent);
        return false;
      }
      recent.push(timestamp);
      attempts.set(key, recent);
      prune(timestamp);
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
