import { Clock, MapPin } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { dayParts, toBn } from "@/lib/format";
import type { EventItem } from "@/lib/types";

/** How many seats are left: null when the event has no limit. */
export const seatsLeft = (e: Pick<EventItem, "capacity" | "registeredCount">) => (e.capacity > 0 ? Math.max(0, e.capacity - e.registeredCount) : null);

/** An event as a ticket: the date on the stub, the details beside it. The whole ticket is one link. */
export default function EventTicket({ event: e, past = false }: { event: EventItem; past?: boolean }) {
  const d = dayParts(e.startsAt);
  const left = seatsLeft(e);
  return (
    <Link href={`/events/${e.id}`} className={`ticket group transition-colors hover:border-brand ${past ? "ticket-past" : ""}`}>
      <div className="ticket-stub">
        <span className={`text-3xl font-extrabold leading-none tabular-nums ${past ? "text-muted" : "text-brand"}`}>{d.day}</span>
        <span className="mt-1.5 text-sm font-semibold">{d.month}</span>
        <span className="text-xs text-faint">{d.year}</span>
      </div>
      <div className="min-w-0 p-4 pl-5">
        <h3 className="text-lg font-bold leading-snug group-hover:text-brand">{e.title}</h3>
        <ul className="mt-2 space-y-1 text-sm text-muted">
          <li className="flex items-center gap-2">
            <Clock className="size-4 shrink-0" aria-hidden />
            {d.weekday}, {d.time}
          </li>
          {e.venue && (
            <li className="flex items-center gap-2">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{e.venue}</span>
            </li>
          )}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {past ? (
            <Badge>শেষ হয়েছে</Badge>
          ) : left === null ? (
            <Badge tone="brand">সবার জন্য খোলা</Badge>
          ) : left === 0 ? (
            <Badge tone="warn">আসন শেষ</Badge>
          ) : (
            <Badge tone="ok">{toBn(left)}টি আসন ফাঁকা</Badge>
          )}
          {e.registeredCount > 0 && <Badge>{toBn(e.registeredCount)} জন নাম লিখিয়েছেন</Badge>}
        </div>
      </div>
    </Link>
  );
}
