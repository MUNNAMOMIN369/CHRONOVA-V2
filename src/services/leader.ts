const LOCK = "chronova-scheduler";

/**
 * Pick one tab to ring alarms when Chronova is open in several.
 *
 * The tab used most recently takes the lock, because that is the one the
 * browser allows to make sound. When it closes, a waiting tab takes over.
 * Without the Web Locks API every tab leads, and the deterministic ring ids in
 * the alarm store still collapse duplicates.
 */
export function electLeader(onChange: (isLeader: boolean) => void): () => void {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) {
    onChange(true);
    return () => onChange(false);
  }

  let disposed = false;
  let held = false;
  let claiming = false;
  let release: (() => void) | null = null;
  let waiting: AbortController | null = null;

  const hold = () => {
    if (disposed) return Promise.resolve();
    held = true;
    claiming = false;
    waiting = null;
    onChange(true);
    return new Promise<void>((resolve) => {
      release = resolve;
    });
  };

  const lost = () => {
    claiming = false;
    if (disposed || !held) return;
    held = false;
    release = null;
    onChange(false);
    queue();
  };

  function queue() {
    const controller = new AbortController();
    waiting = controller;
    locks!.request(LOCK, { signal: controller.signal }, hold).catch(() => {
      if (!controller.signal.aborted) lost();
    });
  }

  const claim = () => {
    if (held || claiming || disposed) return;
    claiming = true;
    waiting?.abort();
    waiting = null;
    locks.request(LOCK, { steal: true }, hold).catch(lost);
  };

  queue();
  window.addEventListener("pointerdown", claim, true);
  window.addEventListener("keydown", claim, true);
  window.addEventListener("focus", claim);

  return () => {
    disposed = true;
    window.removeEventListener("pointerdown", claim, true);
    window.removeEventListener("keydown", claim, true);
    window.removeEventListener("focus", claim);
    waiting?.abort();
    release?.();
    if (held) onChange(false);
    held = false;
  };
}
