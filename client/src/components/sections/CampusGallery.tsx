import { useState, useRef } from 'react';
import { ArrowLeft, ArrowRight, Images, X, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../../context/SiteConfigContext';

const basePhotos = [
  { src: '/assets/nsit-building-real.jpg', title: 'Academic building' },
  { src: '/assets/nsit-auditorium-real.jpg', title: 'Campus auditorium' },
];

export default function CampusGallery({ hall }: { hall: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const { hostInstitution,galleryList } = useSiteConfig();
  const photos=[...basePhotos,...(galleryList||'').split('\n').map(row=>{
    const [title,src]=row.split('|').map(part=>part.trim());
    return {title,src};
  }).filter(item=>item.title&&/^https:\/\//i.test(item.src))];
  const [unavailable,setUnavailable]=useState('');
  const current = photos[index ?? 0] || photos[0];
  const move = (step: number) => setIndex((n) => ((n ?? 0) + photos.length + step) % photos.length);
  return (
    <>
      <button
        type="button"
        className="venue-trigger"
        aria-label="View campus"
        aria-haspopup="dialog"
        onClick={() => {
          setIndex(hall ? 1 : 0);
          dialog.current?.showModal();
        }}
      >
        <Images size={17} />
        <span className="lg:hidden">View campus</span>
        <span className="hidden lg:block" aria-live="polite">
          {photos[hall ? 1 : 0].title}
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="campus-caption"
        className="venue-dialog m-auto w-[94vw] max-w-5xl overflow-auto rounded-2xl bg-[#270c17] text-white backdrop:bg-black/80"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') move(1);
          if (e.key === 'ArrowLeft') move(-1);
        }}
      >
        <div className="relative">
          <button
            className="absolute right-3 top-3 z-10"
            aria-label="Close campus gallery"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
          {index !== null && (
            unavailable===current.src ? <p className="p-10 text-center text-white">Photo unavailable. Try the next view.</p> : <img
              referrerPolicy="no-referrer"
              onError={()=>setUnavailable(current.src)}
              src={current.src}
              alt={current.title + ' at NSIT Bihta'}
              className="h-[min(62dvh,62vw)] w-full bg-black object-contain"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
            <div aria-live="polite">
              <h2 id="campus-caption" className="text-xl font-bold">
                {current.title}
              </h2>
              <Link
                to="/venue"
                className="mt-2 inline-flex items-center gap-1 text-sm text-[#f5d384] hover:underline"
              >
                <MapPin size={16} />
                {hostInstitution.fullAddress}
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <button aria-label="Previous campus photo" onClick={() => move(-1)}>
                <ArrowLeft size={18} />
              </button>
              <span className="text-sm tabular-nums">
                {(index ?? 0) + 1} / {photos.length}
              </span>
              <button aria-label="Next campus photo" onClick={() => move(1)}>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
