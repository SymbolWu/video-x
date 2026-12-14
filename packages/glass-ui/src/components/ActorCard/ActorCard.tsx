import type { ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { MediaArtwork } from "../MediaArtwork/MediaArtwork";

export type ActorCardProps = {
  variant?: "viewer" | "portrait" | "admin";
  name: string;
  portrait?: string;
  meta: ReactNode;
  onOpen: () => void;
};
export function ActorCard({
  variant = "viewer",
  name,
  portrait,
  meta,
  onOpen,
}: ActorCardProps) {
  const admin = variant === "admin";
  const large = variant === "portrait";
  return (
    <article
      className="g2-actor"
      data-variant={variant}
      data-glass-material={variant === "viewer" ? "mist" : undefined}
    >
      <div className="g2-portrait">
        {portrait ? <MediaArtwork src={portrait} alt="" /> : name.slice(0, 1)}
      </div>
      <div
        className="g2-actor-copy"
        data-glass-material={large ? "cinema" : undefined}
      >
        <strong title={name}>{name}</strong>
        <span>{meta}</span>
      </div>
      {!large && <Icon name={admin ? "edit" : "chevronRight"} size={17} />}
      <button
        type="button"
        className="g2-open"
        aria-label={(admin ? "编辑" : "查看") + name}
        onClick={onOpen}
      />
    </article>
  );
}
