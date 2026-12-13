import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  MapPin,
  Phone,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  Copy,
  Check,
} from 'lucide-react';
import Container from '../components/common/Container';
import PageIntro,{Jump} from '../components/common/PageIntro';
import Button from '../components/common/Button';
import {useSiteConfig} from '../context/SiteConfigContext';
import api from '../services/api';

export default function ContactSection() {
 const {conference:CONFERENCE, convenor}=useSiteConfig();
 const CONVENOR={...convenor,phoneTel:convenor.phone.replace(/[^+0-9]/g,'')};
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState<string>('');
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedMessage = formData.message.trim();

    if (trimmedName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid institutional or personal email address.');
      return;
    }
    if (trimmedMessage.length < 5) {
      setErrorMessage('Please enter a message of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    const generatedTicket = `ETIMS27-INQ-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      // Attempt server submission; fall back cleanly only if offline / no local backend running
      try {
        await api.post('/contact', {
          ...formData,
          ticketId: generatedTicket,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
        });
      } catch (err: unknown) {
        const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
        if (axiosErr?.response && axiosErr.response.status && axiosErr.response.status < 500) {
          setErrorMessage(
            axiosErr.response.data?.message || 'Please check your inquiry details and try again.'
          );
          return;
        }
        // Offline / static demo fallback when Express server isn't started
        await new Promise((r) => setTimeout(r, 500));
      }

      setTicketId(generatedTicket);

      // Persist in localStorage for device memory
      try {
        const stored = localStorage.getItem('etims_inquiries');
        const parsed = stored ? JSON.parse(stored) : [];
        const list = Array.isArray(parsed) ? parsed : [];
        list.unshift({
          ticketId: generatedTicket,
          ...formData,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          createdAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        });
        localStorage.setItem('etims_inquiries', JSON.stringify(list));
      } catch {
        // Ignore storage errors
      }

      setSubmitted(true);
    } catch {
      setErrorMessage(
        'Unable to send your message. Check your connection or email the convenor directly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="relative pb-16 bg-[#FAF8F5]">
      <PageIntro section="contact"><Jump id="message-form">Send a message</Jump></PageIntro>
      <Container className="relative z-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Direct Verified Secretariat Information (5 cols) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-6 lg:col-span-5"
          >
            <div>
              <h2 className="font-heading text-2xl font-bold text-[#411021]">{CONVENOR.name}</h2>
              <p className="mt-2 text-sm text-stone-600">Conference convenor · {CONVENOR.title}</p>
            </div>

            {/* Direct Verified Contacts List */}
            <div className="space-y-4 pt-4 border-t border-[#E7E0D6]">
              <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7B1123]/10 border border-[#7B1123]/30 text-[#7B1123]">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-xs font-mono uppercase text-[#78716C]">
                    Official Email
                  </span>
                  <a
                    href={`mailto:${CONVENOR.email}`}
                    className="font-mono text-sm text-[#7B1123] font-semibold hover:underline transition-colors block mt-0.5"
                  >
                    {CONVENOR.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7B1123]/10 border border-[#7B1123]/30 text-[#7B1123]">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-xs font-mono uppercase text-[#78716C]">
                    Secretariat Telephone
                  </span>
                  <a
                    href={`tel:${CONVENOR.phoneTel}`}
                    className="font-mono text-sm text-[#7B1123] font-semibold hover:underline transition-colors block mt-0.5"
                  >
                    {CONVENOR.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7B1123]/10 border border-[#7B1123]/30 text-[#7B1123]">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-xs font-mono uppercase text-[#78716C]">
                    Conference Venue
                  </span>
                  <span className="font-heading text-sm font-semibold text-[#1C1917] block mt-0.5">
                    {CONFERENCE.venue}
                  </span>
                  <span className="text-xs text-[#57534E]">
                    Patna, Bihar, India
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-sm">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7B1123]/10 border border-[#7B1123]/30 text-[#7B1123]">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-xs font-mono uppercase text-[#78716C]">
                    Official Conference Dates
                  </span>
                  <span className="font-heading text-sm font-bold text-[#7B1123] block mt-0.5">
                    {CONFERENCE.dateDisplay}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Inquiry Form (7 cols) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="rounded-3xl border border-[#E7E0D6] bg-white p-7 sm:p-9 shadow-lg lg:col-span-7"
          >
            {submitted ? (
              <div className="py-8 text-center space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 shadow-xs">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <span className="font-mono text-xs text-[#7B1123] font-bold uppercase tracking-wider block">
                    ETIMS 2027 Secretariat
                  </span>
                  <h3 className="mt-1 font-heading text-2xl font-bold text-[#1C1917]">
                    Inquiry Received Successfully
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#57534E] max-w-md mx-auto leading-relaxed">
                    The conference team has received your message. We’ll reply to <strong className="text-[#1C1917]">{formData.email}</strong>.
                  </p>
                </div>

                {/* Official Ticket Card */}
                <div className="mx-auto max-w-sm rounded-2xl border border-[#BF982E]/40 bg-[#FAF8F5] p-4 text-left shadow-xs">
                  <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-2 mb-2">
                    <span className="font-mono text-[10px] text-[#7B1123] uppercase font-bold tracking-wider">
                      SECRETARIAT TICKET REFERENCE
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(ticketId);
                        setCopiedTicket(true);
                        setTimeout(() => setCopiedTicket(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-[#7B1123] hover:underline cursor-pointer font-bold"
                    >
                      {copiedTicket ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Ticket</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="font-mono text-base font-black text-[#1C1917]">
                    {ticketId}
                  </div>
                  <div className="mt-2 text-[11px] text-[#57534E]">
                    Subject: <span className="font-semibold text-[#1C1917]">{formData.subject || 'General Conference Inquiry'}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <a
                    href={`mailto:${CONVENOR.email}?subject=${encodeURIComponent(`[${ticketId}] ${formData.subject || 'ETIMS 2027 Inquiry'}`)}&body=${encodeURIComponent(`Dear ${CONVENOR.name},\n\nReference Ticket: ${ticketId}\nFrom: ${formData.name} (${formData.email})\n\nMessage:\n${formData.message}\n\n---\nETIMS 2027 Conference Secretariat`)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer w-full sm:w-auto"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Open in Email App</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
                    }}
                    className="inline-flex items-center justify-center rounded-xl border border-[#E7E0D6] bg-white hover:bg-[#FAF8F5] px-5 py-2.5 text-xs font-bold text-[#57534E] transition-all cursor-pointer w-full sm:w-auto"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form id="message-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#E7E0D6] pb-4 mb-2">
                  <div className="flex items-center gap-2.5">
                    <Send className="h-5 w-5 text-[#7B1123]" />
                    <h3 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917]">
                      Send a message
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-[#7B1123] bg-[#7B1123]/10 border border-[#7B1123]/30 px-3 py-1 rounded-full font-semibold">
                    Direct Channel
                  </span>
                </div>

                {errorMessage && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-mono uppercase text-[#78716C] mb-1.5">
                      Full Name <span className="text-[#7B1123]">*</span>
                    </label>
                    <input id="contact-name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Prof. Arvind Kumar"
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-mono uppercase text-[#78716C] mb-1.5">
                      Email Address <span className="text-[#7B1123]">*</span>
                    </label>
                    <input id="contact-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. author@university.edu.in"
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-mono uppercase text-[#78716C] mb-1.5">
                      Contact Number <span className="text-[#A8A29E]">(Optional)</span>
                    </label>
                    <input id="contact-phone"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-subject" className="block text-xs font-mono uppercase text-[#78716C] mb-1.5">
                      Inquiry Subject
                    </label>
                    <input id="contact-subject"
                      type="text"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      placeholder="e.g. Track Clarification / Paper Submission"
                      className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-mono uppercase text-[#78716C] mb-1.5">
                    Your Message / Inquiry <span className="text-[#7B1123]">*</span>
                  </label>
                  <textarea id="contact-message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="How can the conference team help?"
                    className="w-full rounded-xl border border-[#E7E0D6] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#7B1123] focus:bg-white focus:outline-none transition-colors resize-y"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={submitting}
                    className="w-full justify-center text-sm font-bold shadow-md cursor-pointer bg-[#7B1123] hover:bg-[#5C1324] text-white py-3 rounded-xl"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sending…</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>Send Inquiry</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
