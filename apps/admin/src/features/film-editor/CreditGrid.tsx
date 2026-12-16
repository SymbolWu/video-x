import { Avatar, Button, Divider, Icon, useSortable } from "@video-x/glass-ui";

export function CreditGrid({
  heading,
  label,
  people,
  candidate = false,
  onRemove,
  onReorder,
}: {
  heading?: string;
  label: string;
  people: { key: string; name: string; art?: string | null }[];
  candidate?: boolean;
  onRemove: (key: string) => void;
  onReorder?: (from: number, to: number) => void;
}) {
  const sortable = useSortable({
    onReorder: (from, to) => onReorder?.(from, to),
  });
  return (
    <>
      {heading && (
        <h3 className="credit-group-heading">
          {heading} <span>{people.length}</span>
          <Divider decorative />
        </h3>
      )}
      <ul className="credit-grid" aria-label={label}>
        {people.map(({ key, name, art }, index) => (
          <li
            key={key}
            className="credit-tile"
            {...(onReorder && sortable.getItemProps(index))}
          >
            {onReorder && (
              <Button
                size="xs"
                className="credit-drag"
                aria-label={"调整" + name + "顺序"}
                icon={<span aria-hidden="true">⠿</span>}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                    return;
                  event.preventDefault();
                  const next = index + (event.key === "ArrowUp" ? -1 : 1);
                  if (next >= 0 && next < people.length) onReorder(index, next);
                }}
              />
            )}
            <Avatar
              name={name}
              src={art ? "/api/art/" + art : undefined}
              size={56}
            />
            <span className="credit-name" title={name}>
              {name}
            </span>
            <Button
              size="xs"
              className="credit-remove"
              aria-label={(candidate ? "移除候选 " : "移除 ") + name}
              icon={<Icon name="close" size={12} />}
              onClick={() => onRemove(key)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
