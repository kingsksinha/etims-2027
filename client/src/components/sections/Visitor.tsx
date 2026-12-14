import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Users, Ticket, Search, Share2, Download, MapPin } from 'lucide-react';
import Container from '../common/Container';
import { useSiteConfig } from '../../context/SiteConfigContext';
import './visitor.css';

const paths = [
  {
    name: 'Present a paper',
    icon: BookOpen,
    links: [
      ['Find a research track', '/tracks'],
      ['Read submission guidelines', '/submission'],
      ['Register for a pass', '/registration'],
      ['Submit with your pass', '/submission'],
    ],
  },
  {
    name: 'Attend the conference',
    icon: Users,
    links: [
      ['Explore the programme', '/#programme'],
      ['Calculate my fee', '/registration#estimate'],
      ['Plan my journey', '/venue'],
    ],
  },
  {
    name: 'Already registered',
    icon: Ticket,
    links: [
      ['Open My ETIMS', '/dashboard'],
      ['Track my paper', '/submission?tab=status#paper-tools'],
      ['Find my pass or receipt', '/registration#pass-lookup'],
    ],
  },
];
export function Journey() {
  const [selected, setSelected] = useState(0);
  const { conference } = useSiteConfig();
  const [sender, setSender] = useState('');
  const invite = [
    sender.trim() ? 'A personal invitation from ' + sender.trim() + '.' : '',
    'Join me at ETIMS 2027 for research talks and discussions at',
    conference.venueShort,
    conference.dateDisplay,
    conference.datesTentative ? '(tentative)' : '',
    location.origin + '/',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <section className="visitor journey" aria-label="Participation options">
      <Container>
        <div className="journey-copy">
          <small>In person · {conference.venueShort}</small>
          <h2>Plan your participation</h2>
          <p>
            Present your research, meet peers across disciplines or join the discussions as an attendee.
            Authors need a delegate pass before submitting a paper.
          </p>
          <details className="invitation">
            <summary>Invite a colleague on WhatsApp</summary>
            <input
              type="text"
              placeholder="Your name (optional)"
              aria-label="Invitation sender"
              value={sender}
              maxLength={80}
              onChange={(e) => setSender(e.target.value)}
            />
            <a href={'https://wa.me/?text=' + encodeURIComponent(invite)} target="_blank" rel="noreferrer">
              <Share2 size={16} /> Preview invitation in WhatsApp
            </a>
          </details>
        </div>
        <div className="journey-options">
          {paths.map(({ name, icon: Icon, links }, i) => (
            <div key={name}>
              <button aria-expanded={selected === i} onClick={() => setSelected(i === selected ? -1 : i)}>
                <Icon size={19} />
                {name}
                <span aria-hidden="true">{selected === i ? '−' : '+'}</span>
              </button>
              {selected === i && (
                <ol>
                  {links.map(([text, to]) => (
                    <li key={text}>
                      <Link to={to}>
                        {text}
                        <ArrowUpRight size={15} />
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

type PromptEvent = Event & { prompt: () => Promise<void> };
let install: PromptEvent | undefined;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  install = event as PromptEvent;
  window.dispatchEvent(new Event('etims-install'));
});
function Install() {
  const [available, setAvailable] = useState(!!install);
  useEffect(() => {
    const update = () => setAvailable(!!install);
    window.addEventListener('etims-install', update);
    return () => window.removeEventListener('etims-install', update);
  }, []);
  if (window.matchMedia('(display-mode: standalone)').matches) return null;
  return available ? (
    <button
      className="add-app"
      onClick={async () => {
        const event = install;
        install = undefined;
        setAvailable(false);
        try {
          await event?.prompt();
        } catch {
          /* Browser menu remains available. */
        }
      }}
    >
      <Download size={16} /> Install ETIMS
    </button>
  ) : (
    <details>
      <summary>Add ETIMS to your phone</summary>
      <p>
        In Safari, tap Share and choose Add to Home Screen. In Chrome, open the menu and choose Install app or
        Add to Home screen when available. Sign-in and transactions require a connection.
      </p>
    </details>
  );
}

function lines(raw?: string) {
  return (raw || '')
    .split('\n')
    .map((line) => line.split('|').map((part) => part.trim()))
    .filter((parts) => parts[0] && parts[1]);
}
export function VisitorGuide() {
  const { conference, speakerList, sessionList, refundPolicy, publicationPolicy } = useSiteConfig();
  const [query, setQuery] = useState('');
  const speakers = lines(speakerList);
  const sessions = lines(sessionList);
  const questions = [
    [
      'Can I attend online?',
      'ETIMS 2027 is an in-person conference at ' +
        conference.venueShort +
        '. No online option has been announced.',
    ],
    [
      'Do I pay before paper submission?',
      'Register first to get a pass ID. Select an available payment method during registration. If desk payment is offered, you can pay at the venue. Verify your pass by email before submitting.',
    ],
    [
      'What does registration cover?',
      'Participation, conference materials and refreshments or meals are included. Publication charges, if any, are separate.',
    ],
    [
      'What happens if my paper is rejected? Can I cancel or get a refund?',
      refundPolicy ||
        'A cancellation and refund policy has not been published here. Contact the secretariat before paying if your attendance depends on acceptance.',
    ],
    [
      'Where will papers be published? Is indexing guaranteed?',
      publicationPolicy ||
        'Publisher and indexing arrangements are unconfirmed. Peer review does not guarantee publication or indexing. Any publication charges will be announced separately.',
    ],
    [
      'Can I attend without presenting?',
      'Yes. Choose the non-presenting co-author or attendee category. Each participant needs their own registration.',
    ],
    [
      'How do I download my certificate?',
      'Open My ETIMS with your registered email or pass ID. After payment verification, manuscript submission and issuance, your participation certificate appears there. Contact the secretariat about other certificate types.',
    ],
    [
      'Where can I stay?',
      'Limited campus accommodation is available on request, subject to confirmation. Check the venue page for nearby hotels and travel options.',
    ],
  ].filter((row) => row.join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="visitor guide" id="programme" tabIndex={-1}>
      <Container>
        <div>
          <small>
            {conference.dateDisplay}
            {conference.datesTentative ? ' · Tentative' : ''}
          </small>
          <h2>Conference programme</h2>
          <h3>Keynote speakers</h3>
          {speakers.length ? (
            speakers.map(([name, role, photo], i) => (
              <div className="programme-row" key={i}>
                {/^https:\/\//i.test(photo || '') && (
                  <img
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    src={photo}
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
                <div>
                  <strong>{name}</strong>
                  <p>{role}</p>
                </div>
              </div>
            ))
          ) : (
            <p>Speaker profiles will appear here once confirmed.</p>
          )}
          <h3>Sessions · India time</h3>
          {sessions.length ? (
            sessions.map(([time, title, room], i) => (
              <div className="programme-row" key={i}>
                <b>{time}</b>
                <div>
                  {title}
                  {room && <p>{room}</p>}
                </div>
              </div>
            ))
          ) : (
            <>
              <p>Session times and rooms are awaiting confirmation.</p>
              <Link to="/dates#programme">See the tentative two-day outline ↗</Link>
            </>
          )}
          <Link to="/venue">
            <MapPin size={16} /> Travel, campus and nearby stays
          </Link>
          <Install />
        </div>
        <div id="faq" tabIndex={-1}>
          <small>Before you register</small>
          <h2>Common questions</h2>
          <label>
            <Search size={18} />
            <input
              type="search"
              aria-label="Search questions"
              placeholder="Search fees, refunds, certificates…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {questions.map(([q, answer]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{answer}</p>
            </details>
          ))}
          {!questions.length && <p>No matches. Try a shorter search or ask the secretariat.</p>}
          <Link to="/contact">
            Ask the secretariat <ArrowUpRight size={16} />
          </Link>
        </div>
      </Container>
    </section>
  );
}

export function Estimate({ register }: { register: (category: string) => void }) {
  const { categories, isEarlyFeeActive, registrationStatus, refundPolicy, publicationPolicy } =
    useSiteConfig();
  const [choice, setChoice] = useState(0);
  const cat = categories[choice] || categories[0];
  if (!cat) return null;
  return (
    <section className="visitor estimate" id="estimate" tabIndex={-1}>
      <div className="estimate-row">
        <label>
          Calculate my fee
          <select value={choice} onChange={(e) => setChoice(Number(e.target.value))}>
            {categories.map((c, i) => (
              <option key={i} value={i}>
                {c.category}
              </option>
            ))}
          </select>
        </label>
        <div aria-live="polite">
          <small>{isEarlyFeeActive ? 'Early' : 'Regular'} · One delegate</small>
          <strong>{isEarlyFeeActive ? cat.earlyFormatted : cat.regularFormatted}</strong>
        </div>
        <button disabled={!registrationStatus.isOpen} onClick={() => register(cat.category)}>
          {registrationStatus.isOpen ? 'Register in this category' : registrationStatus.label}
        </button>
      </div>
      {(!refundPolicy || !publicationPolicy) && <p className="mt-4 text-sm">
        {!refundPolicy && 'Refund and cancellation terms are pending. '}
        {!publicationPolicy && 'Publisher and indexing are unconfirmed. '}
        <Link className="policy-contact" to="/contact">Ask before paying ↗</Link>
      </p>}
      <details>
        <summary>Publication, cancellation and refunds</summary>
        <p>
          {publicationPolicy ||
            'Publisher and indexing are unconfirmed. Any publication charges are separate.'}
        </p>
        <p>
          {refundPolicy ||
            'Refund terms have not been published here. Ask the secretariat before paying if you need confirmation.'}
        </p>
        <Link to="/contact">Contact the secretariat ↗</Link>
      </details>
    </section>
  );
}
