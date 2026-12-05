"use client";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buildIcs, type IcsEvent } from "@/lib/ics";

/** Downloads an .ics file, which opens in the phone's calendar app. Built in the browser; nothing is sent anywhere. */
export default function CalendarButton({ event }: { event: IcsEvent }) {
  const save = () => {
    const text = buildIcs(event);
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "event.ics";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Button variant="outline" icon={CalendarPlus} onClick={save}>
      ক্যালেন্ডারে রাখুন
    </Button>
  );
}
