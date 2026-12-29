// Keep the importer marker for duplicate detection, away from customer-facing text.
const prefix = /^\s*\[IMPORT-VENTES[^\]\r\n]*\](?:\s*·\s*BL d['’]origine\s*:\s*[^·\r\n]*)?(?:\s*·\s*Paiement \(feuille\)\s*:\s*[^·\r\n]*)?/i;
export function manualNote(raw: string | null) {
  if (!raw) return null;
  if (!prefix.test(raw)) return raw.trim() || null;
  return raw.replace(prefix, "").replace(/^\s*·\s*/, "").trim() || null;
}
export function storedNote(raw: string | null, note: string | null) {
  const marker = raw?.match(prefix)?.[0].trim();
  return [marker, manualNote(note)].filter(Boolean).join("\n") || null;
}
