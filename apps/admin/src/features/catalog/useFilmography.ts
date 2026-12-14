import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@video-x/sdk-ts";

export type WorkOrder = {
  sort: "createdAt" | "year" | "rating";
  direction: "asc" | "desc";
};
export const actorDefaultOrder: WorkOrder = {
  sort: "createdAt",
  direction: "desc",
};

export function useFilmography(kind: "actor" | "series", id: string) {
  const actors = kind === "actor";
  const [order, setOrder] = useState<WorkOrder>(
    actors ? actorDefaultOrder : { sort: "year", direction: "asc" },
  );
  const [page, setPage] = useState(1);
  const films = useQuery({
    queryKey: ["filmography", kind, id, order, page],
    placeholderData: actors ? keepPreviousData : undefined,
    queryFn: () =>
      unwrap(
        api.GET("/api/media", {
          params: {
            query: {
              ...(actors ? { actorId: id } : { franchiseId: id }),
              page,
              pageSize: 24,
              ...order,
            },
          },
        }),
      ),
  });
  function applyOrder(next: WorkOrder) {
    setOrder(next);
    setPage(1);
  }
  return { films, order, applyOrder, setPage };
}
