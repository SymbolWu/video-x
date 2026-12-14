import type { ComponentPropsWithRef, CSSProperties } from "react";

export type GlassMaterial = "mist" | "frost" | "dense" | "cinema";
export type GlassSurfaceProps = ComponentPropsWithRef<"div"> & {
  material?: GlassMaterial;
  blur?: number;
  tintOpacity?: number;
};

export function GlassSurface({
  material = "frost",
  blur,
  tintOpacity,
  style,
  ...props
}: GlassSurfaceProps) {
  const surface: CSSProperties & {
    "--g2-blur"?: string;
    "--g2-opacity"?: string;
  } = { ...style };
  if (blur !== undefined) surface["--g2-blur"] = Math.max(0, blur) + "px";
  if (tintOpacity !== undefined)
    surface["--g2-opacity"] = Math.max(0, Math.min(100, tintOpacity)) + "%";
  return <div {...props} style={surface} data-glass-material={material} />;
}
