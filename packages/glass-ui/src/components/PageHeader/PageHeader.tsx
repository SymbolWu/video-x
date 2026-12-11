import { type ReactNode } from "react";

export type HeadingProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
};

export function PageHeader({ title, description, actions }: HeadingProps) {
  return (
    <header className="glass-header">
      <div>
        <h1>{title}</h1>
        {description && <span>{description}</span>}
      </div>
      {actions}
    </header>
  );
}
