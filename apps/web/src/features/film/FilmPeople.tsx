import type { Schemas } from "@video-x/sdk-ts";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
export function FilmPeople({
  title,
  people,
  open,
}: {
  title: string;
  people: Schemas["Person"][];
  open?: (person: Schemas["Person"]) => void;
}) {
  const Person = open ? "button" : "div";
  if (!people.length) return null;
  return (
    <section>
      <h3>
        <Icon name="user" size={13} />
        {title}
        <span className="detail-people-count">全部 {people.length} 位</span>
      </h3>
      <div className="detail-people">
        {people.map((p) => (
          <Person key={p.id} onClick={open ? () => open(p) : undefined}>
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
