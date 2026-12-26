import type { ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { MediaArtwork } from "../MediaArtwork/MediaArtwork";

export type ActorCardProps = {
  variant?: "viewer" | "portrait" | "admin";
  captionPlacement?: "overlay" | "below";
  id?: string;
  href?: string;
  name: string;
  portrait?: string;
  meta: ReactNode;
  onOpen: () => void;
};
export function ActorCard({
  variant = "viewer",
  captionPlacement = "overlay",
  id,
  href,
  name,
  portrait,
  meta,
  onOpen,
}: ActorCardProps) {
  const admin = variant === "admin";
  const large = variant === "portrait";
  const below = large && captionPlacement === "below";
  const trigger = {
    id,
    className: "g2-open",
    "aria-label": (admin ? "编辑" : "查看") + name,
  };
  return (
    <article
      className="g2-actor"
      data-glass-panel={admin || undefined}
      data-variant={variant}
      data-caption={large ? captionPlacement : undefined}
      data-glass-material={variant === "viewer" ? "mist" : undefined}
    >
      <div className="g2-portrait">
        <span aria-hidden="true">{Array.from(name)[0]}</span>
        {portrait && (
          <MediaArtwork
            src={portrait}
            alt=""
            fit={below ? "contain" : "cover"}
          />
        )}
      </div>
      <div
        className="g2-actor-copy"
        data-glass-material={large && !below ? "cinema" : undefined}
      >
        <strong title={name}>{name}</strong>
        <span>{meta}</span>
      </div>
      {!large && <Icon name={admin ? "edit" : "chevronRight"} size={17} />}
      {href ? (
        <a
          {...trigger}
          href={href}
          title={name}
          onClick={(event) => {
            if (
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey
            )
              onOpen();
          }}
        />
      ) : (
        <button {...trigger} type="button" onClick={onOpen} />
      )}
    </article>
  );
}
