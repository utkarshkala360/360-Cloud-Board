/**
 * Full local date + time for a `title` tooltip — pair with any relative
 * ("4h ago") or short exact ("8/15/2026") date display so hovering always
 * reveals the precise local moment, timezone included.
 */
export function fullDateTimeTitle(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const tzName =
    Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
      .formatToParts(d)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  const formatted = d.toLocaleString(undefined, {
    dateStyle: "full",
    timeStyle: "medium",
  });
  return tzName ? `${formatted} ${tzName}` : formatted;
}
