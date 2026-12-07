export function OrthodoxCrossIcon({
  className = 'h-8 w-8',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 6V58M14 28H50"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="6" r="3" fill="currentColor" />
      <circle cx="32" cy="58" r="3" fill="currentColor" />
      <circle cx="14" cy="28" r="3" fill="currentColor" />
      <circle cx="50" cy="28" r="3" fill="currentColor" />
      <path
        d="M24 18L32 24L40 18M24 38L32 32L40 38"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="28"
        r="5.5"
        stroke="currentColor"
        strokeWidth="2.4"
        fill="none"
      />
    </svg>
  );
}
