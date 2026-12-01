import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Art } from "../../shared/Art";
import { CollectionCover } from "../collections/CollectionShelf";
import { Icon } from "../../shared/Icon";
import "./work-profile.css";

export type LibraryScope = {
  kind: "演员" | "系列" | "收藏夹";
  id: string;
  name: string;
};
export function WorkProfile({
  scope,
  folder,
  back,
  favorite,
  busy,
}: {
  scope: LibraryScope;
  folder?: Schemas["Collection"];
  back: () => void;
  favorite: (id: string, isFavorite: boolean) => void;
  busy: boolean;
}) {
  const { kind, id, name } = scope;
  const details = useQuery({
    queryKey: ["work-profile", kind, id],
    enabled: kind !== "收藏夹",
    queryFn: async () => {
      const params = { path: { id } };
      if (kind === "演员") {
        const { record, firstYear, lastYear, cast } = await unwrap(
          api.GET("/api/people/{id}", { params }),
        );
        return {
          art: record.portraitId,
          favorite: record.isFavorite,
          description:
            record.detailedName !== record.fullName
              ? record.detailedName
              : null,
          firstYear,
          lastYear,
          count: record.workCount,
          cast,
        };
      }
      const { record, firstYear, lastYear, cast } = await unwrap(
        api.GET("/api/franchises/{id}", { params }),
      );
      return {
        art: record.coverId ?? record.coverIds?.[0],
        description: record.description,
        firstYear,
        lastYear,
        count: record.workCount,
        cast,
      };
    },
  });
  const profile = details.data;
  const years = [
    ...new Set([profile?.firstYear, profile?.lastYear].filter(Boolean)),
  ].join("–");
  return (
    <header className="work-profile" data-kind={kind}>
      <button className="work-back" onClick={back}>
        <Icon name="arrow" size={15} />
        返回上一页
      </button>
      <div className="work-identity">
        {folder && <CollectionCover folder={folder} />}
        {kind !== "收藏夹" && (
          <span
            className={
              "work-profile-art " + (kind === "演员" ? "portrait" : "")
            }
          >
            <Art
              id={profile?.art}
              alt=""
              fallback={kind === "演员" ? "user" : "film"}
            />
          </span>
        )}
        <div>
          {kind !== "收藏夹" && <small>{kind}</small>}
          <h1>{name}</h1>
          {profile && "favorite" in profile && (
            <button
              className="work-back"
              disabled={busy}
              aria-label="收藏演员"
              aria-pressed={profile.favorite}
              onClick={() => favorite(id, !profile.favorite)}
            >
              <Icon name="heart" size={15} />{" "}
              {profile.favorite ? "已收藏" : "收藏演员"}
            </button>
          )}
          {folder?.description && <p>{folder.description}</p>}
          {folder && <p>{folder.mediaIds.length} 部影片</p>}
          {profile?.description && <p>{profile.description}</p>}
          {profile && (
            <p>
              {profile.count} 部作品{years && " · 馆藏作品年份 " + years}
            </p>
          )}
          {Boolean(profile?.cast.length) && (
            <p>
              {kind === "演员" ? "合作演员" : "参演演员"} ·{" "}
              {profile?.cast.join("、")}
            </p>
          )}
          {details.isError && (
            <p role="alert">
              资料读取失败。{" "}
              <button onClick={() => void details.refetch()}>重试</button>
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
