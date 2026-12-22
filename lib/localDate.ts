/** Calendar date in the user's own time zone, as "YYYY-MM-DD". (toISOString() gives the UTC date, which is tomorrow for US evenings.) */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
