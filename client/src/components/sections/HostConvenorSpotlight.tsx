import { ArrowUpRight, MapPin, Phone, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import Container from '../common/Container';
import { useSiteConfig } from '../../context/SiteConfigContext';

export default function HostConvenorSpotlight({ onReadProfile }: { onReadProfile: () => void }) {
  const { hostInstitution: host, convenor } = useSiteConfig();
  return (
    <section aria-labelledby="venue-title" className="bg-[#faf8f5] py-12 md:py-20">
      <Container className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
        <figure className="relative overflow-hidden rounded-2xl lg:h-full">
          <img
            loading="lazy"
            src="/assets/nsit-auditorium-real.jpg"
            alt="Audience in the NSIT auditorium"
            className="h-full max-h-[580px] min-h-60 w-full object-cover"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-6 pt-16 pb-5 text-sm font-medium text-white">
            NSIT auditorium · Bihta, Patna
          </figcaption>
        </figure>
        <div>
          <p className="mb-4 text-sm font-semibold text-[#7b1123]">Host institution</p>
          <h2
            id="venue-title"
            className="font-heading text-3xl font-bold tracking-tight text-[#411021] md:text-4xl"
          >
            {host.name}
          </h2>
          <p className="my-5 text-[15px] leading-7 text-stone-700">{host.description}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-bold text-[#7b1123]">
            <Link
              to="/venue"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#7b1123] px-4 text-white hover:bg-[#5c1324]"
            >
              <MapPin size={16} />
              Plan your visit
            </Link>
            <button
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 hover:underline"
              onClick={onReadProfile}
            >
              Institute profile <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="mt-7 border-t border-[#dccfc0] pt-6">
            <h3 className="text-xl font-bold text-[#411021]">{convenor.name}</h3>
            <p className="mt-1 text-sm text-stone-600">Conference convenor · {convenor.title}</p>
            <div className="mt-2 flex flex-wrap gap-x-6 text-sm font-semibold text-[#7b1123]">
              <a
                className="inline-flex min-h-11 items-center gap-2 break-all hover:underline"
                href={'mailto:' + convenor.email}
              >
                <Mail size={16} />
                {convenor.email}
              </a>
              <a
                className="inline-flex min-h-11 items-center gap-2 hover:underline"
                href={'tel:' + convenor.phone.replace(/[^\d+]/g, '')}
              >
                <Phone size={16} />
                {convenor.phone}
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
