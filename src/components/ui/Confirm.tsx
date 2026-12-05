"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  /** Name the action, not "OK": "Delete photo", "Suspend member". */
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
};

type Ask = (options: ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<Ask>(() => Promise.resolve(window.confirm("আপনি কি নিশ্চিত?")));

/** Replaces the browser's confirm() with a proper dialog: `if (await confirm({ title: "ছবিটি মুছবেন?" })) …` */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback<Ask>((o) => {
    resolver.current?.(false);
    setOptions(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOptions(null);
  };

  return (
    <Ctx.Provider value={ask}>
      {children}
      <Modal
        open={!!options}
        onClose={() => settle(false)}
        title={options?.title ?? ""}
        footer={
          <>
            <Button variant="ghost" onClick={() => settle(false)}>
              {options?.cancelLabel ?? "বাতিল"}
            </Button>
            <Button variant={options?.tone === "primary" ? "primary" : "danger"} onClick={() => settle(true)} data-autofocus>
              {options?.confirmLabel ?? "নিশ্চিত করুন"}
            </Button>
          </>
        }
      >
        {options?.description && <p className="text-muted">{options.description}</p>}
      </Modal>
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
