export function ModelfolioLogo({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="6"
        fill="var(--accent-primary)"
      />
      <rect x="6" y="6.5" width="12" height="2.4" rx="1.2" fill="#FFFFFF" />
      <rect x="6" y="10.8" width="9" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="6" y="15.1" width="6.5" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.8" />
      <circle cx="16.4" cy="16.3" r="1.9" fill="#FFFFFF" />
    </svg>
  );
}
