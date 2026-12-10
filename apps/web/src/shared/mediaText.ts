export function playTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function runtime(ms?: number | null) {
  if (ms == null || ms <= 0) return "";
  return ms < 60000
    ? Math.floor(ms / 1000) + " 秒"
    : Math.round(ms / 60000) + " 分钟";
}
export function playTimeLong(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return (
    hours +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds).padStart(2, "0")
  );
}
