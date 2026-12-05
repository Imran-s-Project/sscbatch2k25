import type { ReactNode } from "react";

/** The title block at the top of every page: a heading, one sentence of purpose, and the page's main actions. */
export function PageHeader({ title, description, actions, className = "" }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-x-6 gap-y-4 ${className}`}>
      <div className="min-w-0">
        <h1 className="h1">{title}</h1>
        {description && <p className="lead mt-2 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A titled block of a public page (home, notices…). Headings stay plain: structure comes from spacing, not decoration. */
export function Section({
  id,
  title,
  description,
  action,
  children,
  className = "",
}: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`py-12 md:py-16 ${className}`}>
      <div className="container-page">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <h2 className="h1">{title}</h2>
            {description && <p className="lead mt-1.5 max-w-xl">{description}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}
