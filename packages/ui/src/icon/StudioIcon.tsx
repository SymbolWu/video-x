import { Icon, type IconName } from "./Icon";

export const studioNavIcons = {
  intake: "inbox",
  media: "filmGrid",
  mediaV2: "grid",
  people: "users",
  franchises: "layers",
  categories: "folderRounded",
  collections: "bookmark",
  tags: "tag",
  organizations: "film",
  enrich: "refresh",
  jobs: "activity",
  archive: "folder",
  settings: "cpu",
} as const;

export function StudioIcon({ name }: { name: IconName }) {
  return <Icon name={name} size={16} className="icon sm" />;
}
