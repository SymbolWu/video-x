import { ComponentIndex } from "../glass-ui/ComponentIndex";
import { referencePages } from "../glass-ui/Reference";
import type { ComponentName } from "../glass-ui/sections";

export default function Catalog({ name }: { name?: ComponentName }) {
  const Page = name && referencePages.get(name);
  return Page ? <Page /> : <ComponentIndex />;
}
