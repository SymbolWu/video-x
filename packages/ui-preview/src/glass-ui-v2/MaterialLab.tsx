import { useLayoutEffect, useRef, useState } from "react";
import { Button, Icon, Slider, type IconName } from "@video-x/glass-ui";
import { GlassSurface, type GlassMaterial } from "@video-x/glass-ui/v2";
import { useSamples } from "./useSamples";
import "./materials.css";

const surfaces: {
  id: GlassMaterial;
  title: string;
  example: string;
  icon: IconName;
}[] = [
  { id: "mist", title: "轻透", example: "人物卡片", icon: "user" },
  { id: "frost", title: "磨砂", example: "导航与工具栏", icon: "layers" },
  { id: "dense", title: "凝霜", example: "弹窗与菜单", icon: "grid" },
  { id: "cinema", title: "映像", example: "播放控件", icon: "play" },
];

type Settings = { blur: number; tintOpacity: number };
type Adjustments = Partial<Record<GlassMaterial, Settings>>;

export function MaterialLab() {
  const { movies, select } = useSamples();
  const [background, setBackground] = useState("summit");
  const [material, setMaterial] = useState<GlassMaterial>("frost");
  const [adjustments, setAdjustments] = useState<Adjustments>({});
  const [compare, setCompare] = useState(false);
  const presets = useRef<HTMLDivElement>(null);
  const [defaults, setDefaults] = useState<Settings>();
  // Read the actual preset on the unmodified swatch, including theme overrides.
  useLayoutEffect(() => {
    const node = presets.current?.querySelector('[aria-pressed="true"]');
    if (!node) return;
    const style = getComputedStyle(node);
    setDefaults({
      blur: parseFloat(style.getPropertyValue("--g2-blur")),
      tintOpacity: parseFloat(style.getPropertyValue("--g2-opacity")),
    });
  }, [material]);
  const movie = movies.find((item) => item.id === background) ?? movies[0]!;
  const custom = adjustments[material];
  const selected = surfaces.find((item) => item.id === material)!;
  const overrides = compare ? undefined : custom;
  const values = overrides ?? defaults;
  function update(value: Settings | undefined) {
    setCompare(false);
    const changed =
      value &&
      (value.blur !== defaults?.blur ||
        value.tintOpacity !== defaults?.tintOpacity);
    setAdjustments((old) => ({
      ...old,
      [material]: changed ? value : undefined,
    }));
  }
  return (
    <>
      <div
        className="studio-lab"
        style={{ backgroundImage: "url(" + movie.cover + ")" }}
      >
        <div className="lab-backgrounds" role="group" aria-label="材质背景">
          {movies.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.title}
              title={item.title}
              aria-pressed={item.id === background}
              onClick={() => setBackground(item.id)}
            >
              <img src={item.cover} alt="" />
            </button>
          ))}
        </div>
        <GlassSurface className="lab-sample" material={material} {...overrides}>
          <div className="lab-rating">
            <Icon name="star" size={17} />
            {movie.rating.toFixed(1)}
            <span>{movie.quality}</span>
          </div>
          <h2>{movie.title}</h2>
          <p>
            {movie.year} · {movie.genre} · {Math.round(movie.duration / 60)}{" "}
            分钟
          </p>
          <button
            type="button"
            onClick={() => select({ kind: "film", item: movie, edit: false })}
          >
            影片详情
            <Icon name="arrowRight" size={16} />
          </button>
        </GlassSurface>
        <div
          className="lab-presets"
          ref={presets}
          role="group"
          aria-label="选择玻璃材质"
        >
          {surfaces.map((surface) => (
            <button
              key={surface.id}
              type="button"
              data-glass-material={surface.id}
              aria-pressed={material === surface.id}
              aria-label={surface.title}
              onClick={() => {
                setMaterial(surface.id);
                setCompare(false);
              }}
            >
              <Icon name={surface.icon} size={21} />
              <span>
                <strong>{surface.title}</strong>
                <small>{surface.example}</small>
              </span>
              {surface.id === material && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </div>
      <GlassSurface className="lab-editor">
        <header>
          <h2>{selected.title}</h2>
          <code>{material}</code>
          <Button
            size="sm"
            disabled={!custom}
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
          >
            {compare ? "返回调整" : "对照默认"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!custom}
            icon={<Icon name="refresh" size={14} />}
            onClick={() => update(undefined)}
          >
            还原默认
          </Button>
        </header>
        {values && (
          <div className="studio-pair">
            <div>
              模糊 <output>{values.blur} px</output>
              <Slider
                label="模糊"
                disabled={compare}
                max={48}
                value={values.blur}
                onValueChange={(blur) => update({ ...values, blur })}
              />
            </div>
            <div>
              底色不透明度 <output>{values.tintOpacity}%</output>
              <Slider
                label="底色不透明度"
                disabled={compare}
                min={10}
                value={values.tintOpacity}
                onValueChange={(tintOpacity) =>
                  update({ ...values, tintOpacity })
                }
              />
            </div>
          </div>
        )}
        <code className="lab-snippet">
          {'<GlassSurface material="' +
            material +
            '"' +
            (overrides
              ? " blur={" +
                overrides.blur +
                "} tintOpacity={" +
                overrides.tintOpacity +
                "}"
              : "") +
            ">…</GlassSurface>"}
        </code>
        <p className="lab-fallback">
          当前环境使用实底显示，调整仅更新代码参数。
        </p>
      </GlassSurface>
    </>
  );
}
