"use client";

/**
 * The last safety net: it replaces the whole page, including the root layout, so it brings its own <html> and plain styles
 * (the site's stylesheet may be the very thing that failed).
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="bn">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f7fc", color: "#0d1636", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "1.5rem" }}>
        <main style={{ maxWidth: "26rem" }}>
          <h1 style={{ fontSize: "1.6rem", margin: "0 0 .6rem" }}>সাইটটি খুলতে সমস্যা হয়েছে</h1>
          <p style={{ lineHeight: 1.8, margin: "0 0 1.2rem", color: "#4a5578" }}>কিছুক্ষণ পরে আবার চেষ্টা করুন। আপনার কোনো তথ্য হারায়নি।</p>
          <button type="button" onClick={reset} style={{ padding: ".7rem 1.4rem", borderRadius: ".8rem", border: 0, background: "#1f3fd1", color: "#fff", fontSize: "1rem", fontWeight: 700, cursor: "pointer" }}>
            আবার চেষ্টা করুন
          </button>
        </main>
      </body>
    </html>
  );
}
