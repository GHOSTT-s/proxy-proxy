import React from 'react';

interface QuietGateLogoProps {
  compact?: boolean;
}

export const QuietGateLogo: React.FC<QuietGateLogoProps> = ({ compact = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="8" fill="#161F31" stroke="#2B374A" />
        <path
          d="M14 6.5L20 9.2V14.2C20 17.8 17.4 20.8 14 21.8C10.6 20.8 8 17.8 8 14.2V9.2L14 6.5Z"
          stroke="#38BDF8"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="2.2" fill="#38BDF8" />
      </svg>
      {!compact && (
        <span className="font-display text-base font-semibold tracking-tight text-[#F1F5F9]">
          QuietGate
        </span>
      )}
    </span>
  );
};
