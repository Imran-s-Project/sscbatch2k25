import { BadgeCheck, Clock, ExternalLink, GraduationCap, MapPin, School } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { toBn } from "@/lib/format";
import type { Profile } from "@/lib/types";

/**
 * A student's profile as a school ID card: a blue band, the photo hanging over its edge, the name, the three numbers
 * that identify them (roll, group, year) and a stamp that says whether an admin has verified the name.
 */
export default function ProfileCard({ profile: p, headingLevel = 1, className = "" }: { profile: Profile; headingLevel?: 1 | 2; className?: string }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const facts: [string, string][] = [
    ["রোল", p.roll ? toBn(p.roll) : "—"],
    ["গ্রুপ", p.group ?? "—"],
    ["পাসের সাল", p.passingYear ? toBn(p.passingYear) : "—"],
  ];
  const lines: [LucideIcon, string, string | undefined][] = [
    [School, "স্কুল", p.school],
    [MapPin, "জেলা", p.district],
    [GraduationCap, "কলেজ", p.college],
  ];

  return (
    <article className={`id-card mx-auto w-full max-w-md ${className}`}>
      <div className="id-card-band">
        <p className="mt-2 text-center text-sm font-bold">SSC Batch 2K25</p>
        <p className="text-center text-xs opacity-80">শিক্ষার্থী পরিচয়পত্র</p>
      </div>
      <div className="px-6 pb-6 text-center">
        <div className="id-card-photo mx-auto size-[7.5rem] overflow-hidden">
          <Avatar name={p.name} src={p.photoUrl} size={120} className="!size-full" />
        </div>
        <Heading className="mt-3 text-2xl font-extrabold leading-tight">{p.name}</Heading>

        <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-faint">{label}</dt>
              <dd className="mt-0.5 truncate text-sm font-bold">{value}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-4 space-y-2 text-left">
          {lines
            .filter(([, , v]) => v)
            .map(([Icon, label, value]) => (
              <li key={label} className="flex items-start gap-3">
                <Icon className="mt-1 size-4 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs text-faint">{label}</span>
                  <span className="block break-words">{value}</span>
                </span>
              </li>
            ))}
        </ul>

        {p.bio && <p className="mt-4 whitespace-pre-line rounded-2xl bg-surface-2 px-4 py-3 text-left text-[0.95rem] leading-relaxed text-muted">{p.bio}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {p.verified ? (
            <span className="stamp stamp-ok">
              <BadgeCheck className="size-4" aria-hidden />
              যাচাইকৃত
            </span>
          ) : (
            <span className="stamp stamp-warn">
              <Clock className="size-4" aria-hidden />
              যাচাই বাকি
            </span>
          )}
          {p.facebook && (
            <a href={p.facebook} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline">
              ফেসবুক প্রোফাইল
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
