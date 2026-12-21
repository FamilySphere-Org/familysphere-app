import { useId } from 'react';

export function BrandMark({ size = 40 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="brand-mark"
      role="img"
      aria-label="رِفد"
    >
      <defs>
        <linearGradient id={`rifd-g-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#12957a" />
          <stop offset="1" stopColor="#073f36" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#rifd-g-${id})`} />
      <path
        d="M16 42c6-13 13.5-19.5 23-19.5 3.2 0 6.2.8 8.7 2.4"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M16 52c7-9 14-13.5 22-13.5 2.8 0 5.4.5 7.8 1.6"
        fill="none"
        stroke="#8ce6cf"
        strokeWidth="3.4"
        strokeLinecap="round"
        opacity="0.95"
      />
      <circle cx="47" cy="19" r="4.2" fill="#e8b25a" />
    </svg>
  );
}
