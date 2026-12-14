import { createContext, useContext, useState, type ReactNode } from "react";
import { films, people, type Film, type Person } from "./data";

type Selection = (
  | { kind: "film"; item: Film }
  | { kind: "actor"; item: Person }
) & { edit: boolean };
function useSampleState() {
  const [movies, setMovies] = useState(films);
  const [actors, setActors] = useState(people);
  const [favorites, setFavorites] = useState<string[]>(["orbit"]);
  const [saved, setSaved] = useState<string>();
  const [selection, select] = useState<Selection | "search">();
  const [queueIds, setQueueIds] = useState(() => films.map((film) => film.id));
  const queue = queueIds.flatMap(
    (id) => movies.find((film) => film.id === id) ?? [],
  );
  function toggleQueued(id: string) {
    setQueueIds((ids) =>
      ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id],
    );
  }
  // Each preview session owns a checkpoint per film. Ticks stay inside the player.
  const [checkpoints] = useState(() => new Map([["summit", 2636]]));
  const [currentId, setCurrentId] = useState("summit");
  const [autoplay, setAutoplay] = useState(false);
  const current = movies.find((item) => item.id === currentId) ?? films[0]!;
  function toggleFavorite(id: string) {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  }
  function save(target: Selection, name: string) {
    if (target.kind === "film")
      setMovies((prev) =>
        prev.map((movie) =>
          movie.id === target.item.id ? { ...movie, title: name } : movie,
        ),
      );
    else
      setActors((prev) =>
        prev.map((actor) =>
          actor.id === target.item.id ? { ...actor, name } : actor,
        ),
      );
    setSaved(name);
    select(undefined);
  }
  function play(id: string) {
    select(undefined);
    setCurrentId(id);
    setAutoplay(true);
  }
  function playInCinema(id: string) {
    play(id);
    if (location.hash !== "#cinema") location.hash = "cinema";
    window.scrollTo(0, 0);
  }
  return {
    movies,
    checkpoints,
    actors,
    favorites,
    toggleFavorite,
    current,
    play,
    playInCinema,
    queue,
    toggleQueued,
    autoplay,
    setAutoplay,
    selection,
    saved,
    setSaved,
    select,
    save,
  };
}

const Samples = createContext<ReturnType<typeof useSampleState> | null>(null);
export function SampleProvider({ children }: { children: ReactNode }) {
  const state = useSampleState();
  return <Samples.Provider value={state}>{children}</Samples.Provider>;
}
export function useSamples() {
  const samples = useContext(Samples);
  if (!samples) throw new Error("Missing SampleProvider");
  return samples;
}
