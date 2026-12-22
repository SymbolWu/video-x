import type { ReactNode } from "react";
import {
  AppearanceControls,
  type AppearanceControlsProps,
} from "../AppearanceControls/AppearanceControls";
import { Avatar } from "../Avatar/Avatar";

export function AccountPanel({
  name,
  src,
  title,
  value,
  onChange,
  children,
}: Omit<AppearanceControlsProps, "variant"> & {
  name: string;
  src?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="g2-account-panel">
      <header>
        <Avatar name={name} src={src} size={32} />
        <strong>{title}</strong>
      </header>
      <AppearanceControls variant="labeled" value={value} onChange={onChange} />
      {children && <div className="g2-account-actions">{children}</div>}
    </div>
  );
}
