import React from 'react';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ tone = 'dark' }) => {
  const textClass = tone === 'light' ? 'text-white' : 'text-[#0B1B3A]';
  const strokePrimary = tone === 'light' ? '#FFFFFF' : '#0B1B3A';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 font-display text-lg font-bold tracking-tight ${textClass}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="24" height="24" rx="6" stroke={strokePrimary} strokeWidth="2" />
        <path d="M8 19L14 7L20 19" stroke={strokePrimary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10.5 15H17.5" stroke="#0891B2" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>Anam Networks</span>
    </span>
  );
};
