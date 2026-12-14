import React, { useState } from 'react';
import { safeUrl } from '../lib/formatters';

interface ProductVisualProps {
  imageUrl?: string;
  visualType?: string;
  name: string;
  className?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  visualType = 'hardware',
  name,
  className = 'w-full h-full',
}) => {
  const [imgError, setImgError] = useState(false);
  const validSrc = safeUrl(imageUrl);

  if (validSrc && !imgError) {
    return (
      <img
        src={validSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${className} object-cover`}
      />
    );
  }

  return (
    <div
      className={`${className} bg-gradient-to-br from-slate-100 via-slate-50 to-cyan-50/40 flex flex-col items-center justify-center p-6 text-[#0B1B3A] select-none`}
      role="img"
      aria-label={name}
    >
      <svg
        viewBox="0 0 120 90"
        className="w-28 h-20 text-[#0B1B3A]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {visualType === 'bullet_camera' && (
          <>
            <path d="M18 58H32V42H18V58Z" stroke="currentColor" strokeWidth="2.5" />
            <path d="M32 48H46" stroke="#0891B2" strokeWidth="2.5" />
            <path d="M46 34H94L104 42V54L94 58H46V34Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="91" cy="46" r="5" fill="#0B1B3A" />
            <circle cx="91" cy="46" r="2" fill="#06B6D4" />
          </>
        )}
        {visualType === 'dvr' && (
          <>
            <rect x="16" y="34" width="88" height="28" rx="3" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <line x1="26" y1="48" x2="72" y2="48" stroke="#94A3B8" strokeWidth="2" />
            <circle cx="84" cy="48" r="2.5" fill="#0891B2" />
            <circle cx="93" cy="48" r="2.5" fill="#0B1B3A" />
          </>
        )}
        {visualType === 'hdd' && (
          <>
            <rect x="28" y="16" width="64" height="58" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="60" cy="40" r="16" stroke="#0891B2" strokeWidth="2.5" />
            <circle cx="60" cy="40" r="5" fill="#0B1B3A" />
            <path d="M46 62L57 48" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {visualType === 'cable' && (
          <>
            <rect x="24" y="22" width="72" height="50" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="60" cy="47" r="14" stroke="#0891B2" strokeWidth="2.5" />
            <path d="M74 47C88 47 92 64 104 64" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {visualType === 'connector' && (
          <>
            <rect x="34" y="24" width="52" height="36" rx="3" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <path d="M44 24V38M52 24V38M60 24V38M68 24V38M76 24V38" stroke="#0891B2" strokeWidth="2.5" />
            <rect x="46" y="60" width="28" height="12" rx="2" fill="#0B1B3A" />
          </>
        )}
        {visualType === 'power_supply' && (
          <>
            <rect x="28" y="18" width="64" height="56" rx="3" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <path d="M62 30L52 46H62L58 60L70 43H60L62 30Z" fill="#0891B2" />
          </>
        )}
        {visualType === 'rack' && (
          <>
            <rect x="26" y="14" width="68" height="62" rx="3" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <rect x="34" y="22" width="52" height="10" stroke="currentColor" strokeWidth="2" />
            <rect x="34" y="38" width="52" height="10" stroke="currentColor" strokeWidth="2" />
            <rect x="34" y="54" width="52" height="12" stroke="#0891B2" strokeWidth="2" />
          </>
        )}
        {!['bullet_camera', 'dvr', 'hdd', 'cable', 'connector', 'power_supply', 'rack'].includes(visualType) && (
          <>
            <rect x="24" y="26" width="72" height="40" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="42" cy="46" r="6" stroke="#0891B2" strokeWidth="2.5" />
            <line x1="56" y1="42" x2="84" y2="42" stroke="currentColor" strokeWidth="2.5" />
            <line x1="56" y1="50" x2="76" y2="50" stroke="#94A3B8" strokeWidth="2.5" />
          </>
        )}
      </svg>
      <span className="mt-2 text-xs font-medium text-slate-500 tracking-wide">
        Anam Hardware Catalog
      </span>
    </div>
  );
};
