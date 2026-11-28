import Link from 'next/link';
import { Leaf } from 'lucide-react';

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="DigiPan home">
        <span className="brand-icon">
          <Leaf size={24} />
        </span>
        DigiPan<span className="brand-dot">.</span>
      </Link>
      <span className="header-note">A little less food waste.</span>
      <span className="personal-label">
        <span />
        My kitchen
      </span>
    </header>
  );
}
