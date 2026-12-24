import { useState } from "react";
import { ImagePreview } from "@video-x/glass-ui";
import { films, people, stills } from "./data";

const covers = films.map(({ title, cover }) => ({ src: cover, alt: title }));
const portraits = people.map(({ name, portrait }) => ({
  src: portrait,
  alt: name,
}));

function Album({
  title,
  images,
  portrait = false,
}: {
  title: string;
  images: { src: string; alt: string }[];
  portrait?: boolean;
}) {
  const [index, setIndex] = useState<number>();
  return (
    <section className="studio-section">
      <header>
        <h2>{title}</h2>
        <span>{images.length} 张</span>
      </header>
      <div className="studio-album" data-portrait={portrait || undefined}>
        {images.map(({ src, alt }, i) => (
          <button
            type="button"
            key={src}
            onClick={() => setIndex(i)}
            aria-label={"查看原图 · " + alt}
          >
            <img src={src} alt="" />
            {alt}
          </button>
        ))}
      </div>
      <ImagePreview
        title={title}
        images={images}
        index={index ?? 0}
        open={index !== undefined}
        onIndexChange={setIndex}
        onClose={() => setIndex(undefined)}
      />
    </section>
  );
}

export function SampleArt() {
  return (
    <>
      <p>
        选择图片查看原图，用左右方向键翻页。所有素材随预览提供，无需连接片库。
      </p>
      <Album title="影片封面" images={covers} />
      <Album title="演员头像" images={portraits} portrait />
      <Album title="示例剧照" images={stills} />
    </>
  );
}
