import { useState, type CSSProperties } from "react";
import { Icon } from "../Icon/Icon";

export type MediaArtworkProps = {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  fit?: "cover" | "contain";
  priority?: boolean;
};

export function MediaArtwork(props: MediaArtworkProps) {
  return (
    <ArtworkImage
      key={JSON.stringify([props.src, props.fallbackSrc])}
      {...props}
    />
  );
}

function ArtworkImage({
  src,
  fallbackSrc,
  alt,
  fit = "cover",
  priority,
}: MediaArtworkProps) {
  const [image, setImage] = useState(src || fallbackSrc);
  return (
    <span
      className="g2-art"
      data-fit={fit}
      style={
        image
          ? ({
              "--g2-art-fill": "url(" + JSON.stringify(image) + ")",
            } as CSSProperties)
          : undefined
      }
    >
      {image ? (
        <>
          {fit === "contain" && (
            <img className="g2-art-fill" src={image} alt="" loading="lazy" />
          )}
          <img
            src={image}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            onError={() =>
              setImage(image === fallbackSrc ? undefined : fallbackSrc)
            }
          />
        </>
      ) : (
        <span
          className="g2-art-empty"
          role="img"
          aria-label={alt ? alt + "，暂无图片" : "暂无图片"}
        >
          <Icon name="film" size={28} />
          暂无图片
        </span>
      )}
    </span>
  );
}
