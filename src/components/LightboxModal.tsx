import { useEffect } from 'react';
import { X } from 'lucide-react';

export interface LightboxPhoto {
  src: string;
  alt: string;
  title: string;
  caption: string;
}

interface LightboxModalProps {
  photo: LightboxPhoto | null;
  onClose: () => void;
}

export function LightboxModal({ photo, onClose }: LightboxModalProps) {
  useEffect(() => {
    if (!photo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A121C]/90 p-4 sm:p-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng ảnh phóng to"
          className="self-end mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-medium text-white hover:bg-white/25 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>Đóng</span>
        </button>

        <div className="w-full overflow-hidden rounded-2xl border border-white/15 bg-[#1B0C12] shadow-2xl">
          <img
            src={photo.src}
            alt={photo.alt}
            referrerPolicy="no-referrer"
            className="w-full max-h-[75vh] object-contain mx-auto"
          />
        </div>

        <div className="mt-4 text-center text-white/90">
          <p className="font-serif text-xl font-semibold tracking-tight">
            {photo.title}
          </p>
          <p className="mt-1 text-sm text-white/70">{photo.caption}</p>
        </div>
      </div>
    </div>
  );
}
