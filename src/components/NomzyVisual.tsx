import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface NomzyVisualProps {
  src: string;
  alt: string;
  className?: string;
}

export function NomzyVisual({ src, alt, className = '' }: NomzyVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (src.startsWith('svg://')) {
    const key = src.slice('svg://'.length);
    return <SvgCulinaryVisual variant={key} alt={alt} className={className} />;
  }

  if (!src || imgError) {
    return (
      <div
        className={`w-full h-full bg-[#EFEAE1] flex flex-col items-center justify-center p-6 text-[#77716A] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-8 h-8 mb-2 text-[#B8945B]" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#252525] text-center max-w-[180px] truncate">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

function SvgCulinaryVisual({
  variant,
  alt,
  className,
}: {
  variant: string;
  alt: string;
  className?: string;
}) {
  // Signature Iced Drinks layered glass renders
  if (
    variant === 'matcha-pumpkin' ||
    variant === 'pumpkin-honey' ||
    variant === 'chocolate-kabocha' ||
    variant === 'rosemaberry'
  ) {
    const palettes: Record<
      string,
      { top: string; mid: string; base: string; garnish: string; accent: string }
    > = {
      'matcha-pumpkin': {
        top: '#E07A2F',
        mid: '#F5EFE6',
        base: '#4C7C44',
        garnish: '#C95F18',
        accent: '#355A2F',
      },
      'pumpkin-honey': {
        top: '#FAF5ED',
        mid: '#D97B29',
        base: '#5C3824',
        garnish: '#E5A93B',
        accent: '#A85617',
      },
      'chocolate-kabocha': {
        top: '#F7F1E8',
        mid: '#DF942D',
        base: '#3C2217',
        garnish: '#6D3E24',
        accent: '#27150E',
      },
      rosemaberry: {
        top: '#F9F3EC',
        mid: '#6E4632',
        base: '#A72848',
        garnish: '#4E7A50',
        accent: '#7D1933',
      },
    };
    const p = palettes[variant] || palettes['matcha-pumpkin'];

    return (
      <div
        className={`w-full h-full bg-[#EFEAE1] flex items-center justify-center p-5 ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="120" cy="158" rx="44" ry="8" fill="#DED5C7" />
          <path d="M144 14 L126 62" stroke="#B8945B" strokeWidth="4" strokeLinecap="round" />
          <path
            d="M84 42 L91 150 C92 154, 148 154, 149 150 L156 42 Z"
            fill="#FFFFFF"
            fillOpacity="0.65"
            stroke="#C7BEB0"
            strokeWidth="2"
          />
          <path d="M89 112 L91 149 C92 152, 148 152, 149 149 L151 112 Z" fill={p.base} />
          <path d="M87 74 L89 114 L151 114 L153 74 Z" fill={p.mid} />
          <path d="M85 48 Q120 42 155 48 L153 74 Q120 80 87 74 Z" fill={p.top} />
          <rect x="97" y="78" width="14" height="14" rx="3" transform="rotate(10 97 78)" fill="#FFFFFF" fillOpacity="0.45" />
          <rect x="122" y="84" width="14" height="14" rx="3" transform="rotate(-12 122 84)" fill="#FFFFFF" fillOpacity="0.45" />
          <circle cx="120" cy="45" r="5" fill={p.garnish} />
          <circle cx="109" cy="47" r="2.5" fill={p.accent} />
          <circle cx="131" cy="47" r="2.5" fill={p.accent} />
        </svg>
      </div>
    );
  }

  // Garlic Bread & Cheese Garlic Bread
  if (variant === 'garlic-bread' || variant === 'cheese-garlic-bread') {
    const cheesy = variant === 'cheese-garlic-bread';
    return (
      <div
        className={`w-full h-full bg-[#EFEAE1] flex items-center justify-center p-5 ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="120" cy="140" rx="86" ry="18" fill="#FFFFFF" stroke="#E0D8CA" strokeWidth="2" />
          <g transform="rotate(-8 90 95)">
            <rect x="44" y="68" width="84" height="44" rx="18" fill="#C98A42" stroke="#8C561E" strokeWidth="2.5" />
            <rect x="52" y="74" width="68" height="32" rx="12" fill={cheesy ? '#F7D26A' : '#F3DC9C'} />
            <circle cx="72" cy="86" r="2.5" fill="#4A7C44" />
            <circle cx="94" cy="94" r="2.5" fill="#4A7C44" />
            <circle cx="106" cy="84" r="2.2" fill="#4A7C44" />
          </g>
          <g transform="rotate(7 152 106)">
            <rect x="108" y="82" width="84" height="44" rx="18" fill="#C98A42" stroke="#8C561E" strokeWidth="2.5" />
            <rect x="116" y="88" width="68" height="32" rx="12" fill={cheesy ? '#F7D26A' : '#F3DC9C'} />
            <circle cx="136" cy="100" r="2.5" fill="#4A7C44" />
            <circle cx="158" cy="108" r="2.5" fill="#4A7C44" />
            <circle cx="170" cy="98" r="2.2" fill="#4A7C44" />
          </g>
        </svg>
      </div>
    );
  }

  // Soft Drinks & Mineral Water
  const sodaStyles: Record<string, { body: string; label: string; cap: string; isBottle?: boolean }> = {
    'soda-cola': { body: '#2B1816', label: '#B91C1C', cap: '#D4D4D8' },
    'soda-sprite': { body: '#15803D', label: '#FACC15', cap: '#E4E4E7' },
    'soda-fanta': { body: '#EA580C', label: '#1D4ED8', cap: '#FB923C' },
    'soda-pepsi': { body: '#1E3A8A', label: '#DC2626', cap: '#E4E4E7' },
    'mineral-water': { body: '#E0F2FE', label: '#B8945B', cap: '#252525', isBottle: true },
  };
  const s = sodaStyles[variant] || sodaStyles['soda-cola'];

  return (
    <div
      className={`w-full h-full bg-[#EFEAE1] flex items-center justify-center p-5 ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg viewBox="0 0 240 180" className="w-4/5 h-4/5" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="120" cy="154" rx="44" ry="8" fill="#DED5C7" />
        {s.isBottle ? (
          <>
            <rect x="108" y="24" width="24" height="12" rx="3" fill={s.cap} />
            <path
              d="M108 36 L102 62 L94 74 L94 148 C94 152, 146 152, 146 148 L146 74 L138 62 L132 36 Z"
              fill={s.body}
              stroke="#93C5FD"
              strokeWidth="2"
            />
            <rect x="95" y="86" width="50" height="30" fill="#FFFFFF" stroke={s.label} strokeWidth="1.5" />
            <line x1="104" y1="101" x2="136" y2="101" stroke="#B8945B" strokeWidth="2" />
          </>
        ) : (
          <>
            <rect x="88" y="40" width="64" height="110" rx="12" fill={s.body} />
            <rect x="92" y="34" width="56" height="8" rx="3" fill={s.cap} />
            <rect x="88" y="72" width="64" height="36" fill={s.label} />
            <circle cx="105" cy="54" r="3" fill="#FFFFFF" fillOpacity="0.45" />
            <circle cx="132" cy="126" r="2.5" fill="#FFFFFF" fillOpacity="0.35" />
          </>
        )}
      </svg>
    </div>
  );
}
