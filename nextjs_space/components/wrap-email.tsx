/** Renders an email address that prefers to wrap right before the "@" on narrow screens. Pair with `[overflow-wrap:anywhere]`. */
export function WrapEmail({ value }: { value: string }) {
  const at = value.indexOf('@');
  if (at <= 0) return <>{value}</>;
  return <>{value.slice(0, at)}<wbr />{value.slice(at)}</>;
}
