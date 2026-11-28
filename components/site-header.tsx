import { AccountButton } from '@/components/account/account-button';
import { BrandMark } from '@/components/brand-mark';

export function SiteHeader() {
  return (
    <header className="site-header">
      <h1 className="brand">
        <BrandMark size={36} />
        DigiPan
      </h1>
      <AccountButton />
    </header>
  );
}
