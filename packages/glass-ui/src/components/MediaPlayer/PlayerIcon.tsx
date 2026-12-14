const speaker = <path d="M3 9h4l5-4v14l-5-4H3Z" />;
const glyphs = {
  wave: (
    <>
      <path d="M3 10v4M21 10v4" />
      <path d="M7.5 6v12M16.5 7v10" />
      <path d="M12 3v18" />
    </>
  ),
  sound: (
    <>
      {speaker}
      <path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" />
    </>
  ),
  mute: (
    <>
      {speaker}
      <path d="m16 10 5 5m0-5-5 5" />
    </>
  ),
  expand: <path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5" />,
  shrink: <path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5" />,
  captions: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="3" />
      <path d="M6 11h5m4 0h3M6 15h2m4 0h6" />
    </>
  ),
};
export function PlayerIcon({
  name,
}: {
  name: keyof typeof glyphs | "back" | "forward";
}) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "back" || name === "forward" ? (
        <>
          <path
            transform={
              name === "forward" ? "translate(24 0) scale(-1 1)" : undefined
            }
            d="M4 3v5h5M4 8a9 9 0 1 1-1 7"
          />
          <path
            d="M8 12l1-1v5m4-5h1q1 0 1 1v3q0 1-1 1h-1q-1 0-1-1v-3q0-1 1-1"
            strokeWidth="1.25"
          />
        </>
      ) : (
        glyphs[name]
      )}
    </svg>
  );
}
