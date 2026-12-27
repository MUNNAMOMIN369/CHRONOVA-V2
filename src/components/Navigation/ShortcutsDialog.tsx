import { Dialog } from "@/components/ui/Dialog";
import { SHORTCUTS } from "@/hooks/useShortcuts";
import { useUi } from "@/store/ui";

export function ShortcutsDialog() {
  const open = useUi((state) => state.shortcutsOpen);
  const setOpen = useUi((state) => state.setShortcutsOpen);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Keyboard shortcuts" className="md:w-[32rem]">
      <dl className="px-6 pt-3 pb-6 md:px-7">
        {SHORTCUTS.map(({ keys, action }) => (
          <div key={action} className="flex items-center gap-5 border-t border-line py-2.5 first:border-t-0">
            <dt className="flex w-20 shrink-0 items-center gap-1.5">
              {keys.map((key, i) => (
                <span key={key} className="contents">
                  {i > 0 && <span className="text-sm text-ink-mute">to</span>}
                  <kbd className="grid h-7 min-w-7 place-items-center rounded-lg border border-line-strong bg-glass-strong px-2 font-sans text-[0.8125rem] font-medium">
                    {key}
                  </kbd>
                </span>
              ))}
            </dt>
            <dd className="text-sm text-ink-soft">{action}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
