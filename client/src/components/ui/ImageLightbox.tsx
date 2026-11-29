import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';

export interface LightboxPhoto {
  src: string;
  alt: string;
  caption: string;
  tag?: string;
}

interface ImageLightboxProps {
  photos: LightboxPhoto[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

export default function ImageLightbox({
  photos,
  initialIndex,
  isOpen,
  onClose,
}: ImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((prev) => (prev + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose, photos.length]);

  if (!isOpen || photos.length === 0) return null;

  const current = photos[index] || photos[0];

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={current.alt}
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/90 backdrop-blur-md cursor-pointer"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl flex flex-col gap-3">
        {/* Top Bar */}
        <div className="flex items-center justify-between text-white px-1">
          <div className="flex items-center gap-2">
            <ZoomIn className="h-4 w-4 text-[#F3D993]" />
            <span className="text-xs font-mono font-bold text-[#F3D993]">
              {current.tag || 'NSIT CAMPUS GALLERY'}
            </span>
            {photos.length > 1 && (
              <span className="text-xs font-mono text-white/70">
                ({index + 1} / {photos.length})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 p-2 text-white transition-colors cursor-pointer"
            aria-label="Close Lightbox"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Image Stage */}
        <div className="relative overflow-hidden rounded-2xl border border-[#BF982E]/40 bg-[#1C1917] shadow-2xl">
          <img
            src={current.src}
            alt={current.alt}
            decoding="async"
            className="max-h-[75vh] w-full object-contain mx-auto bg-black"
          />

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + photos.length) % photos.length)}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/60 hover:bg-[#7B1123] p-2.5 text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % photos.length)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/60 hover:bg-[#7B1123] p-2.5 text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Caption Bar */}
        <div className="rounded-xl border border-white/15 bg-white/10 backdrop-blur-md px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-white">
          {current.caption}
        </div>
      </div>
    </div>,
    document.body
  );
}
