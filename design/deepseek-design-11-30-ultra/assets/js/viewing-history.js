import { people, personById, seriesById } from "./data.js";

const actorKey = "vx-ultra-favorite-actors";
const seriesKey = "vx-ultra-recent-series";
const seed = people.filter((person) => person.favorite).map((person) => person.id);

export const isViewingHistoryUpdate = (key) => key === actorKey || key === seriesKey || key === null;

export function favoriteActors() {
  try {
    const saved = JSON.parse(localStorage.getItem(actorKey));
    return Array.isArray(saved) ? saved.filter((id) => personById(id)) : [...seed];
  } catch {
    return [...seed];
  }
}

export function toggleFavoriteActor(id) {
  const previous = favoriteActors();
  const saved = previous.includes(id);
  localStorage.setItem(actorKey, JSON.stringify(saved ? previous.filter((item) => item !== id) : [id, ...previous]));
  return !saved;
}

export const recentSeries = () => seriesById(localStorage.getItem(seriesKey)) ?? seriesById("spider");
export const rememberSeries = (id) => localStorage.setItem(seriesKey, id);
