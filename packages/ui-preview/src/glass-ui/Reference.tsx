import { lazy, type ReactNode } from "react";
import { componentHref, components, type ComponentName } from "./sections";

type ApiRow = readonly [
  name: string,
  type: string,
  initial: string,
  description: string,
];

export type ComponentReference = {
  examples: readonly {
    title: string;
    description?: string;
    preview: ReactNode;
    code: string;
  }[];
  props: readonly ApiRow[];
  nested?: readonly { title: string; rows: readonly ApiRow[] }[];
};

const references = import.meta.glob<{ default: ComponentReference }>(
  "./components/*.tsx",
);

export const referencePages = new Map(
  components.map(([name]) => [
    name,
    lazy(async () => {
      const load = references["./components/" + name + ".tsx"];
      if (!load) throw new Error("Missing Glass UI reference for " + name);
      const { default: reference } = await load();
      return { default: () => <Reference name={name} reference={reference} /> };
    }),
  ]),
);

export function ApiTable({
  label,
  rows,
}: {
  label: string;
  rows: readonly ApiRow[];
}) {
  return (
    <div className="glass-doc-api-scroll">
      <table className="glass-doc-api" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">属性</th>
            <th scope="col">类型</th>
            <th scope="col">默认值</th>
            <th scope="col">说明</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, initial, description]) => (
            <tr key={name}>
              <th scope="row">
                <code>{name}</code>
              </th>
              <td>
                <code>{type}</code>
              </td>
              <td>{initial}</td>
              <td>{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Reference({
  name,
  reference,
}: {
  name: ComponentName;
  reference: ComponentReference;
}) {
  const index = components.findIndex(([item]) => item === name);
  const previous = components[index - 1];
  const next = components[index + 1];
  const exportNames =
    name === "Toast" ? "Toast, ToastProvider, useToast" : name;
  return (
    <div className="glass-docs">
      <code className="glass-doc-import">
        {"import { " + exportNames + ' } from "@video-x/glass-ui";'}
      </code>
      <section aria-labelledby="component-examples">
        <h2 id="component-examples">示例</h2>
        <div className="glass-doc-examples">
          {reference.examples.map(({ title, description, preview, code }) => (
            <article className="glass-doc-example" key={title}>
              <header className="glass-doc-heading">
                <h3>{title}</h3>
                {description && <p>{description}</p>}
              </header>
              <div className="glass-doc-sample">{preview}</div>
              <details className="glass-doc-usage">
                <summary>查看用法</summary>
                <pre>
                  <code>{code}</code>
                </pre>
              </details>
            </article>
          ))}
        </div>
      </section>
      <section aria-labelledby="component-api">
        <h2 id="component-api">API</h2>
        <ApiTable label={name + " 属性"} rows={reference.props} />
        {reference.nested?.map(({ title, rows }) => (
          <section key={title}>
            <h3>{title}</h3>
            <ApiTable label={title} rows={rows} />
          </section>
        ))}
      </section>
      <nav className="glass-doc-pagination" aria-label="相邻组件">
        {previous && (
          <a href={componentHref(previous[0])}>
            ‹ {previous[0]} {previous[1]}
          </a>
        )}
        {next && (
          <a href={componentHref(next[0])}>
            {next[0]} {next[1]} ›
          </a>
        )}
      </nav>
    </div>
  );
}
