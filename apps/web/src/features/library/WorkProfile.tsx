import { useQuery } from "@tanstack/react-query";
import { Badge, Button, ErrorNotice } from "@video-x/ui";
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
  const isActor = kind === "演员";
  const isSeries = kind === "系列";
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
          name: record.fullName,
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
        name: record.name,
        art: record.coverId ?? record.coverIds?.[0],
        description: null,
        category: record.categoryName,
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
      {isSeries && profile?.art && (
        <div className="series-profile-band" aria-hidden="true">
          <Art id={profile.art} alt="" />
        </div>
      )}
      <Button
        variant="ghost"
        size="sm"
        className={isActor || isSeries ? "work-text-back" : "work-back"}
        icon={<Icon name="arrow" size={15} />}
        onClick={back}
      >
        返回上一页
      </Button>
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
        <div className="work-profile-copy">
          {kind !== "收藏夹" && <small>{kind}</small>}
          <h1>{profile?.name || name || kind}</h1>
          {folder?.description && <p>{folder.description}</p>}
          {folder && <p>{folder.mediaIds.length} 部影片</p>}
          {profile?.description && <p>{profile.description}</p>}
          {isActor && years && <p>馆藏作品年份 {years}</p>}
          {isSeries && profile && (
            <p className="series-profile-meta">
              {[
                `${profile.count} 部馆藏`,
                "category" in profile ? profile.category : null,
                years && `馆藏年份 ${years}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {Boolean(profile?.cast.length) && (
            <p>
              {kind === "演员" ? "合作演员" : "参演演员"} ·{" "}
              {profile?.cast.join("、")}
            </p>
          )}
          {details.isError && (
            <div className="work-profile-error">
              <ErrorNotice error="资料读取失败。" />
              <Button size="sm" onClick={() => void details.refetch()}>
                重试
              </Button>
            </div>
          )}
        </div>
        {profile && "favorite" in profile && (
          <div className="actor-profile-actions">
            <Badge className="vx-archive-badge">馆藏 {profile.count} 部</Badge>
            <Button
              variant="ghost"
              size="sm"
              className="actor-favorite"
              disabled={busy}
              aria-label="收藏演员"
              aria-pressed={profile.favorite}
              icon={<Icon name="heart" size={13} />}
              onClick={() => favorite(id, !profile.favorite)}
            >
              {profile.favorite ? "已收藏" : "收藏"}
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
