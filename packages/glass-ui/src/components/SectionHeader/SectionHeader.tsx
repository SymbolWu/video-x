import { type HeadingProps } from "../PageHeader/PageHeader";

export function SectionHeader({ title, description, actions }: HeadingProps) {
  return (
    <header className="glass-header">
      <div>
        <h2>{title}</h2>
        {description && <span>{description}</span>}
      </div>
      {actions}
    </header>
  );
}
