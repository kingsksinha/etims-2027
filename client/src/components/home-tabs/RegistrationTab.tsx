import { ArrowRight } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';

export default function RegistrationTab({ onExplore }: { onExplore: () => void }) {
  const { categories, isEarlyFeeActive, terms, registrationStatus } = useSiteConfig();
  return (
    <div className="grid gap-7 lg:grid-cols-[2fr_3fr] lg:items-center lg:gap-12">
      <div>
        <h3 className="font-heading text-3xl font-bold text-[#411021]">Registration fees</h3>
        <p className="mt-3 text-sm font-semibold text-[#7b1123]">
          {isEarlyFeeActive ? 'Early' : 'Regular'} rates · Registration{' '}
          {registrationStatus.label.toLowerCase()}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">{terms.inclusions}</p>
        <button
          type="button"
          onClick={onExplore}
          className="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-[#7b1123] px-5 text-sm font-semibold text-white hover:bg-[#5c1324]"
        >
          {registrationStatus.isOpen ? 'Register now' : 'Registration details'}
          <ArrowRight size={16} />
        </button>
      </div>
      <table className="w-full text-right text-xs tabular-nums sm:text-sm">
        <caption className="sr-only">Registration rates in Indian rupees</caption>
        <thead>
          <tr className="border-b border-[#d3b677]">
            <th className="py-3 text-left" scope="col">
              Delegate category
            </th>
            {['Early', 'Regular'].map((label, i) => (
              <th
                key={label}
                scope="col"
                className={
                  'px-2 py-3 ' +
                  ((i === 0) === isEarlyFeeActive ? 'rounded-t-lg bg-[#5c1324] text-white' : 'text-stone-600')
                }
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c.category} className="border-b border-[#e9e0db]">
              <th scope="row" className="py-3 pr-2 text-left font-medium">
                {c.category}
              </th>
              {[c.earlyFormatted, c.regularFormatted].map((rate, i) => (
                <td
                  key={i}
                  className={
                    'whitespace-nowrap px-2 py-3 ' +
                    ((i === 0) === isEarlyFeeActive
                      ? 'bg-[#faf1e3] font-bold text-[#72172b]'
                      : 'text-stone-600')
                  }
                >
                  {rate}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
