import { Icon, type IconName } from "./Icon";

export function StudioIcon({ name }: { name: IconName }) {
  return <Icon name={name} size={16} className="icon sm" />;
}
