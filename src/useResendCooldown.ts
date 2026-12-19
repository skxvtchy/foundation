import { useCallback, useEffect, useState } from 'react';

/** Seconds a user waits after a code is sent before they can ask for another. */
export const RESEND_SECONDS = 60;

/**
 * Counts down after a code is sent. `start()` on every successful send; `seconds` is 0 when the
 * user may resend. Counts from a deadline, so it stays right if the app was in the background.
 */
export function useResendCooldown(total = RESEND_SECONDS) {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [until]);

  const start = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setUntil(t + total * 1000);
  }, [total]);

  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return { seconds, canResend: seconds === 0, start };
}

/** "0:42" style label for the countdown. */
export const formatCooldown = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
