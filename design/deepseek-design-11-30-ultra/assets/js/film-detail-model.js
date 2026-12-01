export const selectedEdition = (film, id) => film.editions.find((edition) => edition.id === id) ?? film.editions[0];

export function versionCodec(edition) {
  return edition.spec.split(" · ")[1]?.replace(/ \d+bit$/, "");
}

export function editionSpec(edition) {
  return edition.spec.split(" · ").map((part) => part.replace(/ \d+bit$/, "")).join(" · ");
}

export function playbackBadges(film, edition) {
  const [dimensions] = edition.spec.split(" · ");
  return [edition.label, /^\d+×\d+$/.test(dimensions) ? dimensions : null, versionCodec(edition), ...(film.catalogTags ?? [])].filter(Boolean);
}

export const normalizeCollectionName = (value) => value.trim().normalize("NFKC").toLocaleLowerCase("en-US");

export function applyCollectionMembership(collections, drafts, selected, ids) {
  collections.unshift(...drafts);
  let changed = 0;
  for (const entry of collections) {
    if (selected.has(entry.id)) {
      const missing = ids.filter((id) => !entry.films.includes(id));
      if (!missing.length) continue;
      entry.films.push(...missing);
    } else if (ids.length === 1 && entry.films.includes(ids[0])) {
      entry.films = entry.films.filter((id) => id !== ids[0]);
    } else {
      continue;
    }
    changed++;
  }
  return changed;
}
