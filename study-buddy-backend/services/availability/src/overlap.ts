type SlotRow = { id: string; dayOfWeek: number; startMinutes: number; endMinutes: number };

export function intervalsOverlap(
  a: { dayOfWeek: number; startMinutes: number; endMinutes: number },
  b: { dayOfWeek: number; startMinutes: number; endMinutes: number }
): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
}

export function hasOverlapWithAny(
  slot: { dayOfWeek: number; startMinutes: number; endMinutes: number },
  others: SlotRow[],
  excludeId?: string
): boolean {
  for (const o of others) {
    if (excludeId && o.id === excludeId) continue;
    if (intervalsOverlap(slot, o)) return true;
  }
  return false;
}
