import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("starts with a byte-order mark so Excel reads Bengali", () => {
    expect(toCsv([["নাম"]]).charCodeAt(0)).toBe(0xfeff);
  });
  it("quotes commas and quotes, and flattens line breaks", () => {
    expect(toCsv([["a,b", 'say "hi"', "line1\nline2", 3]])).toBe('﻿"a,b","say ""hi""",line1 line2,3');
  });
  it("joins rows with CRLF", () => {
    expect(toCsv([["a"], ["b"]])).toBe("﻿a\r\nb");
  });
  it("defuses spreadsheet formulas", () => {
    expect(toCsv([["=HYPERLINK(\"http://x\")"]])).toBe('﻿"\'=HYPERLINK(""http://x"")"');
    expect(toCsv([["+1", "-2", "@a"]])).toBe("﻿'+1,'-2,'@a");
  });
  it("leaves ordinary text and Bengali alone", () => {
    expect(toCsv([["রহিম উদ্দিন", "2026-12-05 17:00"]])).toBe("﻿রহিম উদ্দিন,2026-12-05 17:00");
  });
});
