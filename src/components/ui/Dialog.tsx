import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { cn } from "@/utils/cn";
import { IconButton } from "./Button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

/** A sheet from the bottom on phones, a centred panel everywhere else. */
export function Dialog({ open, ...props }: DialogProps) {
  return createPortal(
    <AnimatePresence>{open && <Panel key="panel" {...props} />}</AnimatePresence>,
    document.body,
  );
}

function Panel({ onClose, title, children, className }: Omit<DialogProps, "open">) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(panel, onClose);

  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-end justify-center md:items-center md:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/55 backdrop-blur-[6px]"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-[2rem] border border-line bg-solid pb-[env(safe-area-inset-bottom)] shadow-[var(--shade-high)] outline-none md:w-auto md:rounded-[2rem]",
          className,
        )}
        initial={{ y: 28 }}
        animate={{ y: 0 }}
        exit={{ y: 16 }}
        transition={{ type: "spring", stiffness: 420, damping: 38 }}
      >
        <div className="flex items-center justify-between gap-4 pt-5 pr-4 pl-6 md:pt-6 md:pr-5 md:pl-7">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight [font-stretch:106%]">
            {title}
          </h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
