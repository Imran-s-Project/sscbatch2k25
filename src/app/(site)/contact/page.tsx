import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import ContactForm from "@/components/contact/ContactForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSettings } from "@/lib/server-data";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "যোগাযোগ",
  description: "SSC Batch 2K25-এর অ্যাডমিনদের সাথে যোগাযোগ করুন: প্রশ্ন, যাচাইয়ের অনুরোধ বা পরামর্শ পাঠান।",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const { data } = await getSettings();
  const c = data.contact;
  const safeLink = (u?: string) => (u && /^https:\/\//i.test(u) ? u : undefined);

  const rows: { icon: LucideIcon; label: string; text: string; href?: string }[] = [];
  if (c.email) rows.push({ icon: Mail, label: "ইমেইল", text: c.email, href: `mailto:${c.email}` });
  if (c.phone) rows.push({ icon: Phone, label: "ফোন", text: c.phone, href: `tel:${c.phone.replace(/[^\d+]/g, "")}` });
  if (c.address) rows.push({ icon: MapPin, label: "ঠিকানা", text: c.address });
  if (c.hours) rows.push({ icon: Clock, label: "সময়", text: c.hours });
  if (safeLink(c.facebook)) rows.push({ icon: ExternalLink, label: "ফেসবুক", text: "ফেসবুক পেজ", href: safeLink(c.facebook) });

  return (
    <div className="container-page py-8 md:py-12">
      <PageHeader title="যোগাযোগ" description="প্রশ্ন, যাচাইয়ের অনুরোধ বা পরামর্শ থাকলে লিখুন। অ্যাডমিনরা দেখে জবাব দেবেন।" />
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <ContactForm />
        <aside className="card card-pad">
          <h2 className="h2">সরাসরি যোগাযোগ</h2>
          {rows.length ? (
            <dl className="mt-4 grid gap-4">
              {rows.map(({ icon: Icon, label, text, href }) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-sm text-faint">{label}</dt>
                    <dd className="break-words font-semibold">
                      {href ? (
                        <a href={href} {...(href.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="text-brand underline-offset-4 hover:underline">
                          {text}
                        </a>
                      ) : (
                        text
                      )}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-muted">সরাসরি যোগাযোগের তথ্য এখনো যোগ করা হয়নি। ফর্মে বার্তা পাঠান, অ্যাডমিন দেখবেন।</p>
          )}
        </aside>
      </div>
    </div>
  );
}
