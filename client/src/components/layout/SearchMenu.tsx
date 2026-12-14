import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { TAB_NAV_ITEMS } from '../../utils/constants';
import { useSiteConfig } from '../../context/SiteConfigContext';

export default function SearchMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const { tracks } = useSiteConfig();
  const items = [
    {name:'My ETIMS dashboard',to:'/dashboard',detail:'Sign in for passes, payments and certificates'},
    {name:'Verify a certificate',to:'/certificate',detail:'Check an issued participation certificate'},
    {
      name: 'Find my pass or receipt',
      to: '/registration#pass-lookup',
      detail: 'Check payment, correct proof or recover your delegate ID',
    },
    {
      name: 'Track manuscript',
      to: '/submission?tab=status#paper-tools',
      detail: 'Review status and paper tracking',
    },
    { name: 'Verify a delegate pass', to: '/verify', detail: 'QR credential and payment verification' },
    {
      name: 'Download templates',
      to: '/submission?tab=templates#paper-tools',
      detail: 'Word and LaTeX paper formats',
    },
    ...TAB_NAV_ITEMS.map((t) => ({ name: t.label, to: t.path, detail: t.description })),
    ...tracks.map((t) => ({
      name: t.title,
      to: '/tracks?topic=' + encodeURIComponent(t.id) + '#topic-' + t.code,
      detail: t.code + ' · ' + t.tagline,
    })),
  ];
  const results = items.filter((item) =>
    query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((word) => (item.name + ' ' + item.detail + ' ' + item.to).toLowerCase().includes(word)),
  );
  function show() {
    if (document.querySelector('dialog[open],[aria-modal="true"]')) return;
    dialog.current?.showModal();
    field.current?.focus();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show();
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <button
        type="button"
        className="find-site"
        onClick={show}
        title="Search ETIMS (Ctrl+K)"
        aria-label="Search ETIMS"
        aria-haspopup="dialog"
      >
        <Search size={19} />
      </button>
      <dialog
        className="site-search"
        ref={dialog}
        aria-label="Search the conference"
        onClose={() => setQuery('')}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 text-[#70162b]">
            <Search size={21} />
            <input
              type="search"
              aria-label="Find a page or track"
              placeholder="Find a page or track"
              className="min-w-0 flex-1 py-2 text-base text-stone-900"
              value={query}
              ref={field}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  dialog.current?.querySelector('a')?.click();
                }
              }}
            />
            <button
              aria-label="Close search"
              onClick={() => dialog.current?.close()}
              className="cursor-pointer p-2"
            >
              <X size={20} />
            </button>
          </div>
          <div className="max-h-[56dvh] overflow-auto p-2" key={query}>
            {results.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => dialog.current?.close()}
                className="flex items-center justify-between gap-3 rounded-lg p-3 text-sm font-semibold text-[#651127] hover:bg-[#fcf3eb] focus:bg-[#fcf3eb]"
              >
                <span>
                  {item.name}
                  <small className="mt-1 block text-xs font-normal text-stone-600">{item.detail}</small>
                </span>
                <ArrowUpRight className="shrink-0" size={16} />
              </Link>
            ))}
            {!results.length && (
              <p className="p-5 text-sm text-stone-700">
                No matches. Try “pass”, “dates” or a research topic.
              </p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
