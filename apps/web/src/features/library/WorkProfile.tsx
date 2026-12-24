import { useQuery } from "@tanstack/react-query";
import { Alert, Breadcrumb, Button, Icon, Tag } from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Art, DetailArtwork, type CoverView } from "../../shared/Art";
import { CollectionCover } from "../collections/CollectionShelf";
import { libraryScopeLabels, type LibraryScope } from "./libraryModel";
import "./work-profile.css";

export function WorkProfile({
  scope,
  detailCover,
  folder,
  retryFolder,
  back,
  favorite,
  busy,
}: {
  scope: LibraryScope;
  detailCover: CoverView;
  folder?: Schemas["ManagementCollection"];
  retryFolder?: () => void;
  back: () => void;
  favorite: (id: string, isFavorite: boolean) => void;
  busy: boolean;
}) {
  const { kind, id, name } = scope;
  const isActor = kind === "actor";
  const isSeries = kind === "series";
  const details = useQuery({
    queryKey: ["work-profile", kind, id],
    enabled: kind !== "collection",
    queryFn: async () => {
      const params = { path: { id } };
      if (isActor) {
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
        poster: record.coverIds?.[0],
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
  const label = libraryScopeLabels[kind];
  const title = folder?.name || profile?.name || name || label;
  const years = [
    ...new Set([profile?.firstYear, profile?.lastYear].filter(Boolean)),
  ].join("–");
  return (
    <header
      className="work-profile"
      data-kind={kind}
      data-detail-cover={detailCover}
    >
      {isSeries && profile?.art && (
        <div className="series-profile-band" aria-hidden="true">
          <Art id={profile.art} alt="" />
        </div>
      )}
      {kind === "collection" ? (
        <Breadcrumb
          truncateCurrent
          label="收藏位置"
          items={[{ label: "收藏", onClick: back }, { label: title }]}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="work-text-back"
          icon={<Icon name="arrow" size={16} />}
          onClick={back}
        >
          返回上一页
        </Button>
      )}
      <div className="work-identity">
        {folder && <CollectionCover folder={folder} view={detailCover} />}
        {kind !== "collection" && (
          <span className={"work-profile-art " + (isActor ? "portrait" : "")}>
            {isActor ? (
              <Art id={profile?.art} alt="" fallback="user" />
            ) : (
              <DetailArtwork
                view={detailCover}
                backdropId={profile?.art}
                posterId={profile?.poster}
              />
            )}
          </span>
        )}
        <div className="work-profile-copy">
          {kind !== "collection" && <small>{label}</small>}
          <h1>{title}</h1>
          {folder?.description && <p>{folder.description}</p>}
          {folder && <p>{folder.workCount} 部影片</p>}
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
              {isActor ? "合作演员" : "参演演员"} · {profile?.cast.join("、")}
            </p>
          )}
        </div>
        {profile && "favorite" in profile && (
          <div className="actor-profile-actions">
            <Tag>馆藏 {profile.count} 部</Tag>
            <Button
              variant="ghost"
              size="sm"
              className="actor-favorite"
              disabled={busy}
              aria-label="收藏演员"
              aria-pressed={profile.favorite}
              icon={<Icon name="heart" size={16} />}
              onClick={() => favorite(id, !profile.favorite)}
            >
              {profile.favorite ? "已收藏" : "收藏"}
            </Button>
          </div>
        )}
      </div>
      {(details.isError || retryFolder) && (
        <Alert
          tone="danger"
          action={
            <Button
              size="sm"
              onClick={retryFolder ?? (() => void details.refetch())}
            >
              重试
            </Button>
          }
        >
          {label}资料读取失败。
        </Alert>
      )}
    </header>
  );
}
