export default function MeetConnectLogo({ className = '' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={`h-9 w-9 shrink-0 ${className}`}
      data-testid="meetconnect-logo"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#2563eb" />
      <path
        d="M10 12.5C10 10.57 11.57 9 13.5 9h9C24.43 9 26 10.57 26 12.5v5C26 19.43 24.43 21 22.5 21H17l-5.5 4v-4.1A3.5 3.5 0 0 1 10 17.5v-5Z"
        fill="#ffffff"
      />
      <path
        d="M30 17.5c0-1.93-1.57-3.5-3.5-3.5H18c-1.93 0-3.5 1.57-3.5 3.5v5c0 1.93 1.57 3.5 3.5 3.5h5l5.5 4v-4.1a3.5 3.5 0 0 0 1.5-2.9v-5.5Z"
        fill="#dbeafe"
        stroke="#2563eb"
        strokeWidth="1.5"
      />
      <circle cx="18.8" cy="18.8" r="1.8" fill="#475569" />
      <circle cx="23.2" cy="18.8" r="1.8" fill="#475569" />
      <path d="M18 22.2c1.1 1.15 2.4 1.75 3.8 1.75 1.35 0 2.55-.6 3.55-1.75" fill="none" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}
