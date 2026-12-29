import React from 'react';

interface AdminSignatureProps {
  className?: string;
}

/**
 * Authentic flowing executive pen signature (non-font vector strokes)
 * for Admin Jihadul Islam.
 */
export const AdminSignature: React.FC<AdminSignatureProps> = ({ className = 'w-44 h-12' }) => {
  return (
    <svg
      viewBox="0 0 210 58"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Jihadul Islam Signature"
    >
      {/* Main continuous flowing pen strokes */}
      <path
        d="M 24 19 C 37 7, 54 6, 48 21 C 42 36, 28 52, 18 47 C 11 44, 21 31, 43 27 C 57 24, 61 17, 63 27 C 65 34, 69 20, 74 26 C 78 31, 83 22, 87 27 C 91 31, 96 10, 100 18 C 102 25, 97 34, 105 27 C 111 22, 115 29, 122 25 C 128 21, 134 13, 137 22 C 139 29, 133 34, 142 26 C 149 20, 156 28, 165 24 C 174 20, 181 26, 194 21"
        stroke="#173464"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Accent stroke */}
      <path
        d="M 62 14 C 65 11, 68 11, 71 13"
        stroke="#173464"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Confident underline flourish */}
      <path
        d="M 32 45 C 74 38, 132 35, 186 36"
        stroke="#173464"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
};
