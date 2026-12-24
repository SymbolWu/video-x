import { useState } from "react";
import { ImagePreview, SectionHeader } from "@video-x/glass-ui";
import { Art, artUrl } from "../../shared/Art";
import "./film-stills.css";

export function FilmStills({ ids }: { ids: string[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (!ids.length) return null;
  return (
    <section aria-label="剧照">
      <SectionHeader title="剧照" description={`${ids.length} 张`} />
      <div className="film-stills">
        {ids.map((id, index) => (
          <button
            className="vx-plain-button"
            key={id}
            aria-label={`查看第 ${index + 1} 张剧照`}
            onClick={() => setActive(index)}
          >
            <Art id={id} alt="" />
          </button>
        ))}
      </div>
      {active !== null && (
        <ImagePreview
          variant="stills"
          images={ids.map((id, index) => ({
            src: artUrl(id)!,
            alt: `第 ${index + 1} 张剧照`,
          }))}
          index={active}
          open
          onIndexChange={setActive}
          onClose={() => setActive(null)}
        />
      )}
    </section>
  );
}
