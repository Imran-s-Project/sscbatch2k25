"use client";
import { CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type Tone = "success" | "error" | "info";
type Item = { id: number; tone: Tone; text: string };
type Api = { success: (text: string) => void; error: (text: string) => void; info: (text: string) => void };

const NOOP: Api = { success: () => {}, error: () => {}, info: () => {} };
const Ctx = createContext<Api>(NOOP);

const ICONS = { success: CheckCircle2, error: TriangleAlert, info: Info };
const COLORS = { success: "text-[#4fd6a3]", error: "text-[#ff8a9b]", info: "text-[#9db0ff]" };

/**
 * Short messages that confirm what just happened ("Published") or what went wrong. Use `const toast = useToast()`.
 * The same word the button used is the word the toast uses.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (tone: Tone, text: string) => {
      const id = ++next.current;
      setItems((all) => [...all.slice(-3), { id, tone, text }]);
      setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4000);
    },
    [dismiss],
  );

  const api = useMemo<Api>(() => ({ success: (t) => push("success", t), error: (t) => push("error", t), info: (t) => push("info", t) }), [push]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map((t) => {
          const Icon = ICONS[t.tone];
          return (
            <button key={t.id} type="button" className="toast text-left" onClick={() => dismiss(t.id)} aria-label={`${t.text} (বন্ধ করতে চাপুন)`}>
              <Icon className={`size-5 shrink-0 ${COLORS[t.tone]}`} aria-hidden />
              <span>{t.text}</span>
            </button>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
