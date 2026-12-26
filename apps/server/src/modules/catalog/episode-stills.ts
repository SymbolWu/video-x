const limit = 12;

// Include both ends when sampling a run of episodes or a single gallery.
function evenlySpaced<T>(items: T[], count: number): T[] {
  if (count >= items.length) return items;
  if (count === 1) return [items[Math.floor(items.length / 2)]!];
  return Array.from(
    { length: count },
    (_, index) =>
      items[Math.round((index * (items.length - 1)) / (count - 1))]!,
  );
}

export function selectEpisodeStills(galleries: string[][]): string[] {
  const groups = galleries.map((ids) => ({
    ids: [...new Set(ids)],
    selected: new Set<string>(),
  }));
  const used = new Set<string>();
  while (used.size < limit) {
    const available = groups.filter((g) => g.ids.some((id) => !used.has(id)));
    if (!available.length) break;
    const remaining = limit - used.size;
    const share = Math.floor(remaining / available.length);
    const extra = new Set(
      evenlySpaced(available, remaining % available.length),
    );
    // Give short galleries first pick when different episodes share an image.
    for (const group of available.sort((a, b) => a.ids.length - b.ids.length)) {
      const count = share + (extra.has(group) ? 1 : 0);
      if (!count) continue;
      const candidates = group.ids.filter((id) => !used.has(id));
      for (const id of evenlySpaced(candidates, count)) {
        group.selected.add(id);
        used.add(id);
      }
    }
  }
  // Redistributing unused slots must not change episode or gallery order.
  return groups.flatMap((g) => g.ids.filter((id) => g.selected.has(id)));
}
