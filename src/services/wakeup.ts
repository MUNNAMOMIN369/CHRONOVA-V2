export interface Wakeup {
  /** Replace any pending wake-up with one `delayMs` from now. */
  schedule: (delayMs: number) => void;
  dispose: () => void;
}

const WORKER_SOURCE =
  "let t;onmessage=e=>{clearTimeout(t);if(e.data>=0)t=setTimeout(()=>postMessage(0),e.data)}";

/**
 * A timer that keeps time in background tabs.
 *
 * Browsers slow setTimeout in hidden pages to as little as once a minute.
 * Timers inside a worker are not slowed that way, so the countdown to the next
 * event runs there. Without worker support it falls back to a page timer; every
 * deadline is an absolute timestamp, so a late wake-up is late but never wrong.
 */
export function createWakeup(onWake: () => void): Wakeup {
  let worker: Worker | null = null;
  let url = "";
  let timer = 0;
  let pending = -1;

  const fallBack = () => {
    worker?.terminate();
    worker = null;
    if (pending >= 0) schedule(pending);
  };

  function schedule(delayMs: number) {
    pending = Math.max(0, delayMs);
    if (worker) {
      worker.postMessage(pending);
      return;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(onWake, pending);
  }

  try {
    url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = onWake;
    worker.onerror = fallBack;
  } catch {
    worker = null;
  }

  return {
    schedule,
    dispose() {
      worker?.terminate();
      worker = null;
      pending = -1;
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    },
  };
}
