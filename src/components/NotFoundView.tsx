import { Button } from "./ui/Button";

/** Shown for a page that does not exist. It is a roll-call joke: this name is not on the list. */
export default function NotFoundView({ title = "পাতাটি খুঁজে পাওয়া যায়নি", children }: { title?: string; children?: string }) {
  return (
    <div className="container-narrow grid justify-items-center gap-5 py-20 text-center md:py-28">
      <div className="register w-full max-w-sm text-left" aria-hidden="true">
        <div className="register-row">
          <span className="register-sl">৪০৪</span>
          <span className="font-semibold text-muted">এই পাতাটি তালিকায় নেই</span>
          <span />
        </div>
      </div>
      <h1 className="h1">{title}</h1>
      <p className="lead max-w-md">{children ?? "লিংকটি ভুল হতে পারে, অথবা পাতাটি সরিয়ে ফেলা হয়েছে।"}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button href="/" size="lg">
          হোমে ফিরুন
        </Button>
        <Button href="/students" size="lg" variant="outline">
          শিক্ষার্থীদের তালিকা
        </Button>
      </div>
    </div>
  );
}
