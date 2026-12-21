import React from 'react';

export function BlockchainCertificateIllustration({ className = 'w-full max-w-md' }) {
  return (
    <svg viewBox="0 0 480 340" fill="none" className={className} aria-hidden="true">
      {/* Subtle backdrop circles in Mint & Teal */}
      <circle cx="240" cy="170" r="146" fill="#7FD8C4" fillOpacity="0.22" />
      <circle cx="240" cy="170" r="106" fill="#DCF5EE" fillOpacity="0.7" />
      <circle cx="380" cy="74" r="24" fill="#FF6B4A" fillOpacity="0.22" />

      {/* Ledger network connections */}
      <line x1="78" y1="88" x2="150" y2="128" stroke="#145457" strokeWidth="2" strokeDasharray="5 5" />
      <line x1="402" y1="90" x2="332" y2="132" stroke="#145457" strokeWidth="2" strokeDasharray="5 5" />
      <line x1="88" y1="252" x2="155" y2="215" stroke="#145457" strokeWidth="2" strokeDasharray="5 5" />
      <line x1="392" y1="250" x2="328" y2="215" stroke="#145457" strokeWidth="2" strokeDasharray="5 5" />

      {/* Node blocks */}
      {[
        [78, 88, 'DID', '#0D3B3D', '#FFFFFF'],
        [402, 90, 'INDY', '#145457', '#FFFFFF'],
        [88, 252, 'VC', '#7FD8C4', '#0D2B2C'],
        [392, 250, 'QR', '#FF6B4A', '#0D2B2C'],
      ].map(([cx, cy, label, fill, textColor]) => (
        <g key={label}>
          <circle cx={cx} cy={cy} r="25" fill={fill} fillOpacity="0.22" />
          <circle cx={cx} cy={cy} r="20" fill={fill} />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fill={textColor}
            fontSize="11"
            fontWeight="700"
            fontFamily="Sora, sans-serif"
          >
            {label}
          </text>
        </g>
      ))}

      {/* Central academic certificate card */}
      <rect x="132" y="70" width="216" height="200" rx="18" fill="#FFFFFF" stroke="#0D3B3D" strokeWidth="2.2" />
      <rect x="132" y="70" width="216" height="46" rx="16" fill="#0D3B3D" />
      <rect x="132" y="102" width="216" height="14" fill="#0D3B3D" />
      <text
        x="240"
        y="98"
        textAnchor="middle"
        fill="#CFE9E2"
        fontSize="11"
        fontWeight="700"
        fontFamily="Sora, sans-serif"
        letterSpacing="0.06em"
      >
        PROVISIONAL CERTIFICATE
      </text>

      {/* Document lines */}
      <rect x="156" y="136" width="124" height="10" rx="5" fill="#0D3B3D" fillOpacity="0.2" />
      <rect x="156" y="156" width="168" height="8" rx="4" fill="#D6E5E0" />
      <rect x="156" y="172" width="146" height="8" rx="4" fill="#D6E5E0" />
      <rect x="156" y="192" width="96" height="8" rx="4" fill="#7FD8C4" fillOpacity="0.65" />

      {/* Verified seal */}
      <circle cx="300" cy="224" r="24" fill="#DCF5EE" stroke="#0B7A60" strokeWidth="2" />
      <path d="M290 224l7 7 13-14" stroke="#0B7A60" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* Bottom BCovrin badge */}
      <rect x="156" y="218" width="112" height="24" rx="12" fill="#EEF5F2" stroke="#D6E5E0" />
      <text
        x="212"
        y="234"
        textAnchor="middle"
        fill="#0D3B3D"
        fontSize="10"
        fontWeight="700"
        fontFamily="Manrope, sans-serif"
      >
        BCovrin Testnet
      </text>
    </svg>
  );
}

export function BannerNetworkIllustration({ className = 'w-52 h-36' }) {
  return (
    <svg viewBox="0 0 240 160" fill="none" className={className} aria-hidden="true">
      <rect x="18" y="24" width="78" height="52" rx="14" fill="#145457" stroke="#7FD8C4" strokeOpacity="0.55" />
      <rect x="144" y="24" width="78" height="52" rx="14" fill="#145457" stroke="#7FD8C4" strokeOpacity="0.55" />
      <rect x="80" y="92" width="80" height="52" rx="14" fill="#7FD8C4" fillOpacity="0.22" stroke="#7FD8C4" />
      <line x1="96" y1="50" x2="144" y2="50" stroke="#7FD8C4" strokeWidth="2" strokeDasharray="4 3" />
      <line x1="65" y1="76" x2="96" y2="104" stroke="#7FD8C4" strokeWidth="2" />
      <line x1="175" y1="76" x2="144" y2="104" stroke="#FF6B4A" strokeWidth="2" />
      <circle cx="120" cy="50" r="4" fill="#FF6B4A" />
      <text x="57" y="54" textAnchor="middle" fill="#CFE9E2" fontSize="11" fontWeight="700" fontFamily="Sora, sans-serif">
        INDY
      </text>
      <text x="183" y="54" textAnchor="middle" fill="#CFE9E2" fontSize="11" fontWeight="700" fontFamily="Sora, sans-serif">
        DID
      </text>
      <text x="120" y="122" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Sora, sans-serif">
        BCovrin
      </text>
    </svg>
  );
}
