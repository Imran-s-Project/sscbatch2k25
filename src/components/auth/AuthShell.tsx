import type { ReactNode } from "react";

/** The frame of the login, register and password pages: a title, a card for the form, one line underneath for the other way in. */
export default function AuthShell({ title, description, children, footer, wide = false }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <div className="container-page flex justify-center py-10 md:py-16">
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <div className="mb-6 text-center">
          <h1 className="h1">{title}</h1>
          {description && <p className="lead mt-2">{description}</p>}
        </div>
        <div className="card card-pad md:p-8">{children}</div>
        {footer && <p className="mt-5 text-center text-muted">{footer}</p>}
      </div>
    </div>
  );
}
