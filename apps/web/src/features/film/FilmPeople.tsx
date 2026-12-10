import type { Schemas } from "@video-x/sdk-ts";
import type { MouseEvent } from "react";
import { SectionHeader } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
export function FilmPeople({
  title,
  people,
  open,
}: {
  title: string;
  people: Schemas["Person"][];
  open?: (person: Schemas["Person"], trigger: HTMLElement) => void;
}) {
  const Person = open ? "button" : "div";
  if (!people.length) return null;
  return (
    <section>
      <SectionHeader
        title={
          <>
            <Icon name="user" size={13} /> {title}
          </>
        }
        action={
          <span className="detail-people-count">全部 {people.length} 位</span>
        }
      />
      <div className="detail-people">
        {people.map((p) => (
          <Person
            key={p.id}
            data-library-origin={open ? `actor:${p.id}` : undefined}
            onClick={
              open
                ? (event: MouseEvent<HTMLElement>) =>
                    open(p, event.currentTarget)
                : undefined
            }
          >
            <span className="detail-person-art">
              <Art id={p.portraitId} alt="" fallback="user" />
            </span>
            <span className="detail-person-copy">
              <b>{p.fullName}</b>
              <small>{p.workCount} 部馆藏</small>
            </span>
          </Person>
        ))}
      </div>
    </section>
  );
}
