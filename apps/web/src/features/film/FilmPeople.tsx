import type { Schemas } from "@video-x/sdk-ts";
import { Avatar, Icon, SectionHeader } from "@video-x/glass-ui";
import { artUrl } from "../../shared/Art";

export function FilmPeople({
  title,
  people,
  open,
}: {
  title: string;
  people: Schemas["Person"][];
  open: (person: Schemas["Person"], trigger: HTMLElement) => void;
}) {
  if (!people.length) return null;
  return (
    <section>
      <SectionHeader
        title={
          <>
            <Icon name="user" size={13} /> {title}
          </>
        }
        actions={
          <span className="detail-people-count">全部 {people.length} 位</span>
        }
      />
      <div className="detail-people">
        {people.map((p) => (
          <button
            className="vx-plain-button"
            type="button"
            key={p.id}
            data-library-origin={`actor:${p.id}`}
            onClick={(event) => open(p, event.currentTarget)}
          >
            <span aria-hidden="true">
              <Avatar name={p.fullName} src={artUrl(p.portraitId)} size={42} />
            </span>
            <span className="detail-person-copy">
              <b>{p.fullName}</b>
              <small>{p.workCount} 部馆藏</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
