export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 48"
      width="1em"
      height="0.75em"
      aria-hidden
      focusable="false"
    >
      <ellipse cx="32" cy="40" rx="26" ry="7" fill="#f4f0ea" />
      <path
        d="M10 38c2-16 14-30 30-32 2 10 6 18 14 24-10 4-26 8-44 8z"
        fill="#c62828"
      />
      <circle cx="52" cy="28" r="6.5" fill="#f4f0ea" />
      <path
        d="M12 36c8-2 24-4 40-2"
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.95"
      />
    </svg>
  );
}
