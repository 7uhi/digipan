/** The "Fresh timer" app icon. Small sizes drop the tick marks and thicken the hand. */
export function BrandMark({ size = 36 }: { size?: number }) {
  const small = size < 48;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="brand-mark">
      <rect width="100" height="100" rx="22" fill="#1F4A3A" />
      <rect x="44" y="13" width="12" height="8" rx="3" fill="#DCF2A7" />
      <circle cx="50" cy="54" r="30" fill="#FBF7F0" />
      {!small && (
        <path d="M50 29v4M75 54h-4M50 79v-4M25 54h4" stroke="#C9BFAE" strokeWidth="3" strokeLinecap="round" />
      )}
      <path d="M50 54c0-11 6.5-18 19-20-1.5 12.5-8 19.5-19 20z" fill="#5FA04A" />
      <path d={small ? 'M50 54H37' : 'M50 54H38'} stroke="#1F4A3A" strokeWidth={small ? 5 : 4} strokeLinecap="round" />
      <circle cx="50" cy="54" r={small ? 4.5 : 4} fill="#1F4A3A" />
    </svg>
  );
}
