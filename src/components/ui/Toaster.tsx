import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useUi, type Toast } from "@/store/ui";
import { cn } from "@/utils/cn";

export function Toaster() {
  const toasts = useUi((state) => state.toasts);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-7 md:pl-28"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useUi((state) => state.dismissToast);
  const [held, setHeld] = useState(false);

  // Hovering holds the message open, so nobody has to race an Undo button.
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => dismiss(toast.id), toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [held, toast.id, toast.durationMs, dismiss]);

  const Icon = toast.tone === "warning" ? CircleAlert : toast.tone === "success" ? Check : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      className="pointer-events-auto flex max-w-md items-center gap-3 rounded-[1.375rem] border border-line-strong bg-solid/90 py-2.5 pr-2 pl-4 shadow-[var(--shade-high)] backdrop-blur-xl"
    >
      {Icon && (
        <Icon
          aria-hidden
          className={cn("size-5 shrink-0", toast.tone === "warning" ? "text-danger" : "text-good")}
          strokeWidth={2}
        />
      )}
      <div className="min-w-0 py-0.5 leading-snug">
        <p className="text-[0.9375rem] font-medium">{toast.message}</p>
        {toast.detail && <p className="text-sm text-ink-soft">{toast.detail}</p>}
      </div>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.run();
            dismiss(toast.id);
          }}
          className="shrink-0 rounded-full px-3 py-2 text-sm font-semibold text-accent-text hover:bg-glass-strong"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss message"
        onClick={() => dismiss(toast.id)}
        className="grid size-8 shrink-0 place-items-center rounded-full text-ink-mute hover:bg-glass-strong hover:text-ink"
      >
        <X aria-hidden className="size-4" />
      </button>
    </motion.div>
  );
}
