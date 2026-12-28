import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2, Send } from 'lucide-react';
import Reveal from './Reveal';

// EmailJS identifiers are public by design; restrict allowed domains in the EmailJS dashboard.
const SERVICE_ID = 'service_herfqvr';
const TEMPLATE_ID = 'template_oj8gvmj';
const PUBLIC_KEY = 'GW3FyIAi55zfoJRE2';

const EMPTY = { name: '', email: '', subject: '', message: '' };

const Contact = () => {
  const { state } = useLocation();
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error

  useEffect(() => {
    if (!state?.enquiry) return;
    setStatus('idle');
    setForm((prev) => ({ ...prev, subject: `Print of "${state.enquiry}"` }));
  }, [state]);

  const field = (name) => ({
    id: name,
    name,
    required: true,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: 'field',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Hidden field: people leave it empty, form bots fill it in.
    if (new FormData(e.currentTarget).get('website')) {
      setStatus('sent');
      return;
    }
    setStatus('sending');
    try {
      const { default: emailjs } = await import('@emailjs/browser');
      await emailjs.send(SERVICE_ID, TEMPLATE_ID, form, { publicKey: PUBLIC_KEY });
      setForm(EMPTY);
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  };

  return (
    <section id="contact" className="py-20 lg:py-28">
      <div className="shell grid gap-10 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <h2 className="section-title">Say hello</h2>
          <p className="mt-5 max-w-md text-lg text-muted">
            Ask about a print, suggest a collaboration, or tell me which photo you liked. I usually reply within 24 hours.
          </p>
        </Reveal>

        {status === 'sent' ? (
          <div role="status" className="self-center">
            <h3 className="font-display text-3xl">Message sent</h3>
            <p className="mt-2 text-muted">Thank you for reaching out. I’ll get back to you soon.</p>
            <button type="button" className="btn-outline mt-6" onClick={() => setStatus('idle')}>
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="field-label">Name</label>
                <input type="text" autoComplete="name" {...field('name')} />
              </div>
              <div>
                <label htmlFor="email" className="field-label">Email</label>
                <input type="email" autoComplete="email" {...field('email')} />
              </div>
            </div>
            <div>
              <label htmlFor="subject" className="field-label">Subject</label>
              <input type="text" {...field('subject')} />
            </div>
            <div>
              <label htmlFor="message" className="field-label">Message</label>
              <textarea rows={5} {...field('message')} />
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={status === 'sending'} className="btn-primary">
                {status === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {status === 'sending' ? 'Sending…' : 'Send message'}
              </button>
              {status === 'error' && (
                <p role="alert" className="text-sm text-danger">
                  Your message didn’t send. Check your connection and try again.
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
};

export default Contact;
