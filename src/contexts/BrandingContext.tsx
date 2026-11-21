import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BRAND_ASSETS, type AppBrandingSettings } from '../types/uawb';

interface BrandingContextValue {
  logoUrl: string;
  faviconUrl: string;
  applyLogoEverywhere: boolean;
  brandingRecord: AppBrandingSettings | null;
}

const BrandingContext = createContext<BrandingContextValue>({
  logoUrl: BRAND_ASSETS.logo,
  faviconUrl: BRAND_ASSETS.logo,
  applyLogoEverywhere: true,
  brandingRecord: null,
});

function upsertHeadLink(rel: string, href: string) {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
}

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [brandingRecord, setBrandingRecord] = useState<AppBrandingSettings | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'app_settings', 'branding'),
      (snap) => {
        if (snap.exists()) {
          setBrandingRecord(snap.data() as AppBrandingSettings);
        } else {
          setBrandingRecord(null);
        }
      },
      () => {
        // Fallback to default bundled logo if branding doc has not yet been created
      }
    );
    return () => unsub();
  }, []);

  const customLogo = brandingRecord?.logoUrl?.trim() || '';
  const customFavicon = brandingRecord?.faviconUrl?.trim() || '';
  const applyEverywhere = brandingRecord ? Boolean(brandingRecord.applyLogoEverywhere) : true;

  const effectiveLogo = customLogo || BRAND_ASSETS.logo;
  const effectiveFavicon = customFavicon || effectiveLogo;

  useEffect(() => {
    upsertHeadLink('icon', effectiveFavicon);
    upsertHeadLink('shortcut icon', effectiveFavicon);
    upsertHeadLink('apple-touch-icon', effectiveFavicon);
  }, [effectiveFavicon]);

  return (
    <BrandingContext.Provider
      value={{
        logoUrl: applyEverywhere ? effectiveLogo : BRAND_ASSETS.logo,
        faviconUrl: effectiveFavicon,
        applyLogoEverywhere: applyEverywhere,
        brandingRecord,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
};

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}
