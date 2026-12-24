import { ComponentIndex } from "./ComponentIndex";
import { referencePages } from "./Reference";
import type { ComponentName } from "./sections";
import { layoutComponents } from "./Navigation";

export default function Catalog({ name }: { name?: ComponentName }) {
  const Page = name && referencePages.get(name);
  return Page ? <Page /> : <ComponentIndex layout={layoutComponents} />;
}
