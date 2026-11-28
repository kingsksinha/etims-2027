import { useState, useMemo } from 'react';
import { Sparkles, ArrowRight, CheckCircle2, Search } from 'lucide-react';
import { RESEARCH_TRACKS } from '../../utils/constants';

interface TrackMatcherWidgetProps {
  /** Called when the user clicks "Submit to this Track". */
  onSelectTrack: (trackId: string) => void;
  compact?: boolean;
}

const TRACK_SYNONYMS: Record<string, string[]> = {
  'track-1': [
    'ai', 'ml', 'deep learning', 'neural', 'nlp', 'llm', 'gpt', 'computer vision',
    'cybersecurity', 'blockchain', 'cloud', 'big data', 'data science', 'software',
    'algorithm', 'iot', 'network security', 'federated', 'agent', 'python',
  ],
  'track-2': [
    'concrete', 'structural', 'earthquake', 'seismic', 'bridge', 'geotechnical',
    'soil', 'highway', 'traffic', 'transport', 'water', 'wastewater', 'urban',
    'smart city', 'bim', 'construction', 'sustainable building', 'civil', 'cement',
  ],
  'track-3': [
    'solar', 'wind', 'renewable', 'power grid', 'smart grid', 'microgrid', 'ev',
    'electric vehicle', 'battery', 'inverter', 'transformer', 'motor', 'drive',
    'high voltage', 'power electronics', 'protection', 'substation', 'energy',
  ],
  'track-4': [
    'robotics', 'automation', '3d printing', 'additive manufacturing', 'cnc',
    'cad', 'cam', 'thermal', 'heat transfer', 'cfd', 'turbine', 'composite',
    'industry 4.0', 'vibrations', 'ic engine', 'mechanical', 'mechatronics',
  ],
  'track-5': [
    '5g', '6g', 'antenna', 'wireless', 'rf', 'vlsi', 'fpga', 'asic', 'embedded',
    'microcontroller', 'sensor', 'iot', 'signal processing', 'image processing',
    'optical fiber', 'satellite', 'ece', 'semiconductor', 'radar',
  ],
  'track-6': [
    'physics', 'chemistry', 'mathematics', 'nanomaterial', 'nanoparticle', 'quantum',
    'photonics', 'laser', 'polymer', 'catalysis', 'differential equation', 'numerical',
    'spectroscopy', 'graphene', 'applied science', 'biotech', 'material science',
  ],
  'track-7': [
    'management', 'marketing', 'finance', 'hr', 'human resource', 'supply chain',
    'logistics', 'startup', 'entrepreneurship', 'fintech', 'ecommerce', 'mba',
    'leadership', 'operations', 'strategy', 'consumer', 'esg', 'business',
  ],
  'track-8': [
    'linguistics', 'literature', 'english', 'communication', 'education', 'pedagogy',
    'library', 'archive', 'ethics', 'sociology', 'philosophy', 'policy', 'digital humanities',
    'media', 'culture', 'psychology', 'knowledge management', 'repository',
  ],
};

const SAMPLE_QUERIES = [
  'Deep Learning for Medical Imaging',
  'Seismic Retrofitting of Concrete Bridges',
  'Solar Microgrid & EV Charging',
  '5G Antenna & Embedded IoT',
  'Supply Chain Analytics & FinTech',
];

export default function TrackMatcherWidget({ onSelectTrack, compact = false }: TrackMatcherWidgetProps) {
  const [query, setQuery] = useState('');

  const matchResult = useMemo(() => {
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) return null;

    const tokens = cleaned.split(/[\s,;/]+/).filter((t) => t.length >= 2);
    let bestTrack = RESEARCH_TRACKS[0];
    let bestScore = 0;
    let matchedKeywords: string[] = [];

    for (const track of RESEARCH_TRACKS) {
      let score = 0;
      const hits = new Set<string>();
      const haystack = `${track.title} ${track.tagline} ${track.illustrativeTopics.join(' ')}`.toLowerCase();
      const synonyms = TRACK_SYNONYMS[track.id] || [];

      for (const syn of synonyms) {
        if (cleaned.includes(syn)) {
          score += syn.includes(' ') ? 6 : 4;
          hits.add(syn);
        }
      }

      for (const tok of tokens) {
        if (haystack.includes(tok)) {
          score += 2;
          hits.add(tok);
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestTrack = track;
        matchedKeywords = Array.from(hits).slice(0, 4);
      }
    }

    if (bestScore === 0) return null;
    const confidence = Math.min(98, Math.max(68, 60 + bestScore * 4));
    return { track: bestTrack, confidence, matchedKeywords };
  }, [query]);

  return (
    <div
      className={`rounded-2xl sm:rounded-3xl border border-[#BF982E]/45 bg-white ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      } shadow-sm space-y-3.5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7B1123]/10 text-[#7B1123] border border-[#7B1123]/20">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-heading text-sm sm:text-base font-bold text-[#1C1917]">
              Smart Track Finder — Which Track Fits Your Paper?
            </h3>
            <p className="text-[11px] text-[#57534E]">
              Enter your manuscript title or domain keywords to get an instant track recommendation (T1–T8).
            </p>
          </div>
        </div>
      </div>

      {/* Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B1123]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Deep reinforcement learning for solar smart grids..."
          className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Sample Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono font-bold uppercase text-[#78716C] mr-1">Try:</span>
        {SAMPLE_QUERIES.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => setQuery(sample)}
            className="rounded-full border border-[#E7E0D6] bg-[#FAF8F5] hover:border-[#7B1123]/40 hover:text-[#7B1123] px-2.5 py-1 text-[10.5px] font-medium text-[#57534E] transition-colors cursor-pointer"
          >
            {sample}
          </button>
        ))}
      </div>

      {/* Matched Output */}
      {query.trim() && (
        <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] p-3.5 sm:p-4">
          {matchResult ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#7B1123] px-2.5 py-0.5 text-[10px] font-mono font-bold text-white">
                    {matchResult.track.code} &bull; {matchResult.track.number}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    {matchResult.confidence}% Topic Match
                  </span>
                </div>
                <h4 className="font-heading text-sm sm:text-base font-bold text-[#1C1917]">
                  {matchResult.track.title}
                </h4>
                <p className="text-[11px] text-[#57534E]">
                  Matched terms:{' '}
                  <span className="font-mono font-semibold text-[#7B1123]">
                    {matchResult.matchedKeywords.join(', ')}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectTrack(matchResult.track.id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer shrink-0"
              >
                <span>Submit to {matchResult.track.code}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#57534E]">
              No exact keyword match yet — multidisciplinary topics are welcome across all 8 tracks! Try a technical keyword like <em>AI</em>, <em>concrete</em>, <em>solar</em>, <em>VLSI</em>, or <em>management</em>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
