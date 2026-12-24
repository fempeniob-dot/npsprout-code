/**
 * Homepage headline treatment for in-app greetings: everything after the first comma
 * (usually the member's name) is set in the brand serif-italic accent, e.g.
 * "Welcome back, *Dr. Doe*". Text without a comma renders unchanged.
 */
export function AccentGreeting({ text, accentClassName = 'text-[#a7dfc1]' }: { text: string; accentClassName?: string }) {
  const i = text.indexOf(', ');
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i + 1)}{' '}
      <span className={`font-serif font-normal italic ${accentClassName}`}>{text.slice(i + 2)}</span>
    </>
  );
}
