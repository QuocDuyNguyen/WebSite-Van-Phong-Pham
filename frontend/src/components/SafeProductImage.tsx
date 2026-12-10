import { useState } from 'react';
import { ImageOff } from 'lucide-react';

type SafeProductImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
};

export default function SafeProductImage({ src, alt, className = 'h-full w-full object-cover', loading = 'lazy' }: SafeProductImageProps) {
  const [failed, setFailed] = useState(!src);

  return (
    <span className="block h-full w-full overflow-hidden bg-surface-container-low">
      {!failed && src ? (
        <img src={src} alt={alt} loading={loading} referrerPolicy="no-referrer" className={className} onError={() => setFailed(true)} />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-on-surface-variant" role="img" aria-label={`${alt} image unavailable`}>
          <ImageOff className="h-7 w-7" aria-hidden="true" />
          <span className="sr-only">Image unavailable</span>
        </span>
      )}
    </span>
  );
}
