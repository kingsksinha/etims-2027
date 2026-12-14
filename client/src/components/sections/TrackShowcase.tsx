import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Search, X } from 'lucide-react';
import Container from '../common/Container';
import { useSiteConfig } from '../../context/SiteConfigContext';

export default function TrackShowcase() {
  const { tracks, submissionStatus } = useSiteConfig();
  const [selection, setSelection] = useState(0);
  const [query, setQuery] = useState('');
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = tracks.map((track,i)=>({track,i})).filter(({track})=>{
    const text = [track.title,track.code,track.tagline,...track.illustrativeTopics].join(' ').toLowerCase();
    return terms.every(term=>text.includes(term));
  });
  const index = matches.find(({i})=>i===selection)?.i ?? matches[0]?.i ?? 0;
  const active = tracks[index];
  if (!active) return null;
  const submit = '/submission?track=' + encodeURIComponent(active.id);
  const preview = (
    <article className="relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-2xl bg-[#250c19] p-5 text-white lg:h-full lg:p-9">
      <img
        key={active.id}
        className="absolute inset-0 -z-20 h-full w-full object-cover"
        loading="lazy"
        alt=""
        src={'/assets/tracks/track_' + (index + 1) + '.jpg'}
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#190811] via-[#190811]/85 to-[#190811]/5" />
      <p className="mb-3 mt-16 text-xs font-semibold tracking-widest text-[#f5d384]">
        Track {String(index + 1).padStart(2, '0')} / {tracks.length}
      </p>
      <h3 className="font-heading text-2xl font-bold leading-tight lg:text-3xl">{active.title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-white/90">{active.tagline}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {[...active.illustrativeTopics].sort((a,b)=>{
          const score=(topic:string)=>terms.filter(t=>topic.toLowerCase().includes(t)).length;
          return score(b)-score(a);
        }).slice(0, 4).map((topic, i) => (
          <li key={i} className="rounded-md border border-white/30 bg-black/20 px-2 py-1 text-xs">
            {topic}
          </li>
        ))}
      </ul>
      <Link
        className="mt-6 inline-flex min-h-11 w-fit items-center gap-4 rounded-lg bg-[#f5d384] px-5 text-sm font-bold text-[#40091a] hover:bg-white"
        to={submit}
      >
        {submissionStatus.isOpen ? 'Submit to ' + active.code : 'Submission information'}
        <ArrowUpRight size={16} />
      </Link>
    </article>
  );
  return (
    <section className="bg-[#FAF8F5] py-12 lg:py-20" aria-labelledby="track-heading">
      <Container>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 lg:mb-9">
          <h2
            id="track-heading"
            className="font-heading text-3xl font-bold tracking-tight text-[#411021] sm:text-5xl"
          >
            Research tracks
          </h2>
          <Link
            to="/tracks"
            className="inline-flex min-h-11 items-center gap-2 border-b border-[#BF982E] text-sm font-bold text-[#7B1123]"
          >
            Compare all tracks <ArrowRight size={16} />
          </Link>
        </div>
        <div className="topic-finder">
          <Search size={19} aria-hidden="true"/>
          <input aria-label="Search research tracks by topic" value={query}
            placeholder="Search by topic, e.g. robotics"
            onChange={e=>setQuery(e.target.value)}/>
          <span role="status">{matches.length} {matches.length===1?'track':'tracks'}</span>
          {query && <button aria-label="Clear topic search" onClick={()=>setQuery('')}><X size={18}/></button>}
        </div>
        {!matches.length ? <p className="py-5">No matching tracks. Try a broader topic or <button className="cursor-pointer font-bold underline" onClick={()=>setQuery('')}>show all tracks</button>.</p> :
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
          <div className="hidden lg:block">{preview}</div>
          <div className="border-t border-[#d9cdc5]">
            {matches.map(({track, i}) => (
              <div key={track.id} className="border-b border-[#d9cdc5]">
                <button
                  type="button"
                  aria-pressed={index === i}
                  onClick={() => setSelection(i)}
                  className={
                    'flex min-h-16 w-full cursor-pointer items-center gap-3 px-2 py-3 text-left text-sm font-semibold sm:gap-5 sm:px-4 sm:text-base ' +
                    (index === i ? 'bg-[#5c1324] text-white' : 'text-[#38262a] hover:bg-[#f2e9e3]')
                  }
                >
                  <span
                    className={'font-mono text-xs ' + (index === i ? 'text-[#f5d384]' : 'text-[#7b1123]')}
                  >
                    {track.code}
                  </span>
                  {track.title}
                  <ArrowRight
                    size={17}
                    className={
                      'ml-auto shrink-0 ' +
                      (index === i ? 'rotate-90 text-[#f5d384] lg:rotate-180' : 'opacity-50')
                    }
                  />
                </button>
                {index === i && <div className="py-3 lg:hidden">{preview}</div>}
              </div>
            ))}
          </div>
        </div>}
      </Container>
    </section>
  );
}
