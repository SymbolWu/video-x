import { Icon, type IconName } from "../Icon/Icon";

export type MediaActionProps = {
  icon: IconName;
  label: string;
  pressed?: boolean;
  onClick: () => void;
};

export function MediaAction({
  icon,
  label,
  pressed,
  onClick,
}: MediaActionProps) {
  return (
    <button
      className="g2-action"
      data-glass-material="cinema"
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
