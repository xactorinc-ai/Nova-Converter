interface NovaLogoProps {
  size?: number;
  className?: string;
}

export function NovaLogo({ size = 30, className = '' }: NovaLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="nova-brand-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#nova-brand-grad)" />
      {/* Abstract 4-point nova star core */}
      <path
        d="M16 7.5L18.1 13.9L24.5 16L18.1 18.1L16 24.5L13.9 18.1L7.5 16L13.9 13.9L16 7.5Z"
        fill="#FFFFFF"
      />
      {/* Subtle opposing conversion chevrons */}
      <path
        d="M10.5 7.5L7.5 7.5L7.5 10.5"
        stroke="#DDD6FE"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.5 24.5L24.5 24.5L24.5 21.5"
        stroke="#BFDBFE"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
