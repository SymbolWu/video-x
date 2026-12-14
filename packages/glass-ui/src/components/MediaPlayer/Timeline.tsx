import { useState } from "react";

export function time(seconds: number) {
  const total = Math.floor(seconds);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => n.toString().padStart(2, "0"))
    .join(":");
}

export function Range({
  label,
  value,
  max,
  onChange,
  valueText,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
  valueText: string;
}) {
  return (
    <input
      className="g2-range"
      type="range"
      min={0}
      max={max}
      disabled={!max}
      value={value}
      aria-label={label}
      aria-valuetext={valueText}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      style={{
        backgroundSize: (max ? (100 * value) / max : 0) + "% 4px,100% 4px",
      }}
    />
  );
}

// Native time and volume ranges keep their own arrow-key increments.
export function SeekBar({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [preview, setPreview] = useState<number>();
  const seconds = preview ?? value;
  const hide = () => setPreview(undefined);
  return (
    <div
      className="g2-seek"
      onPointerMove={(event) => {
        if (!max) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const fraction = (event.clientX - left - 6) / Math.max(1, width - 12);
        setPreview(Math.round(max * Math.max(0, Math.min(1, fraction))));
      }}
      onPointerLeave={hide}
      onPointerCancel={hide}
      onPointerUp={(event) => {
        if (event.pointerType !== "mouse") hide();
      }}
      onKeyDown={hide}
    >
      <Range
        label="播放进度"
        max={max}
        value={value}
        valueText={time(value) + " / " + time(max)}
        onChange={onChange}
      />
      {max > 0 && (
        <span
          data-glass-material="cinema"
          aria-hidden="true"
          className="g2-target"
          data-preview={preview !== undefined || undefined}
          style={{
            left: "clamp(44px, " + (seconds / max) * 100 + "%, 100% - 44px)",
          }}
        >
          {time(seconds)}
        </span>
      )}
    </div>
  );
}
