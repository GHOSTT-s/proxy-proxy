import React, { useState } from 'react';
import { Shield } from 'lucide-react';

interface SiteImageProps {
  src: string;
  alt: string;
  fallbackLabel: string;
  aspectClass?: string;
}

export const SiteImage: React.FC<SiteImageProps> = ({
  src,
  alt,
  fallbackLabel,
  aspectClass = 'aspect-[16/9]',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[#1F2937] bg-[#0E1420] ${aspectClass}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0E1420] via-[#162032] to-[#0B0F17] p-8 text-center">
          <div className="space-y-2">
            <Shield className="mx-auto h-9 w-9 text-[#38BDF8]" />
            <p className="text-sm font-medium text-[#CBD5E1]">{fallbackLabel}</p>
          </div>
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F17]/40 via-transparent to-transparent"
      />
    </div>
  );
};
