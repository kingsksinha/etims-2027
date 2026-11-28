import { Link } from 'react-router-dom';
import { Award, BookOpen, Users, BadgeCheck, ArrowRight } from 'lucide-react';
import Container from '../common/Container';

const OUTCOMES = [
  {
    icon: BookOpen,
    accent: 'maroon',
    badge: 'PUBLICATION PATHWAY',
    title: 'Peer-Reviewed Proceedings',
    description:
      'Double-blind evaluated manuscripts across 8 multidisciplinary tracks prepared to standardized IEEE/Springer guidelines.',
  },
  {
    icon: Award,
    accent: 'gold',
    badge: 'RECOGNITION',
    title: 'Best Paper Awards',
    description:
      'Certificates of Excellence & merit recognition awarded to top-scoring original research papers in each technical track.',
  },
  {
    icon: Users,
    accent: 'maroon',
    badge: 'ACADEMIC EXCHANGE',
    title: 'Keynotes & Industry Panels',
    description:
      'Plenary addresses, technical oral/poster sessions, and collaborative discussions with IIT, NIT, and industry leaders.',
  },
  {
    icon: BadgeCheck,
    accent: 'gold',
    badge: 'CREDENTIALS',
    title: 'Verified Certificates',
    description:
      'Official physical & QR-verifiable Certificate of Paper Presentation or Participation issued to all registered delegates.',
  },
];

export default function ConferenceOutcomesStrip() {
  return (
    <section className="relative py-16 sm:py-20 bg-white border-b border-[#E7E0D6]">
      <Container>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#7B1123] block mb-1.5">
              Conference Takeaways &amp; Impact
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-black text-[#1C1917]">
              Outcomes, Awards &amp; <span className="text-[#7B1123]">Delegate Benefits</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/submission"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
            >
              <span>Submit Paper</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/registration"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BF982E] bg-[#FAF8F5] hover:bg-white px-4 py-2.5 text-xs font-bold text-[#7B1123] transition-all"
            >
              <span>View Fee Tiers</span>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {OUTCOMES.map((item) => {
            const Icon = item.icon;
            const isGold = item.accent === 'gold';
            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] hover:bg-white hover:border-[#7B1123]/40 hover:shadow-md p-5 transition-all flex flex-col justify-between space-y-3"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                        isGold
                          ? 'bg-[#BF982E]/15 border-[#BF982E]/40 text-[#8C6D1F]'
                          : 'bg-[#7B1123]/10 border-[#7B1123]/25 text-[#7B1123]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#78716C]">
                      {item.badge}
                    </span>
                  </div>

                  <h3 className="font-heading text-base font-bold text-[#1C1917] group-hover:text-[#7B1123] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#57534E] leading-relaxed">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
