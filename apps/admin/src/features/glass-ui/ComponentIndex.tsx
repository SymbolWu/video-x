import { useState } from "react";
import { categories, componentHref } from "./sections";

export function ComponentIndex({
  layout = [],
}: {
  layout?: readonly (readonly [string, string, string])[];
}) {
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const groups = categories
    .map(({ id, label, components }) => ({
      id,
      label,
      entries: [...(id === "layout" ? layout : []), ...components].filter(
        (component) => component.join(" ").toLowerCase().includes(keyword),
      ),
    }))
    .filter(({ entries }) => entries.length > 0);
  return (
    <div className="glass-docs">
      <input
        type="search"
        className="glass-doc-search"
        aria-label="搜索组件"
        placeholder="输入组件名或用途"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {groups.length === 0 && <p role="status">没有匹配的组件</p>}
      {groups.map(({ id, label, entries }) => (
        <section key={id} aria-labelledby={"category-" + id}>
          <h2 id={"category-" + id}>{label}</h2>
          <ul className="glass-doc-directory">
            {entries.map(([name, title, description]) => (
              <li key={name}>
                <a href={componentHref(name)}>
                  <strong>
                    {name} {title}
                  </strong>
                  <span>{description}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
