import { AlertCircle, CheckCircle } from 'lucide-react';

export default function Message({ tone = 'error', children }) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 text-sm ${tone === 'error' ? 'text-danger' : 'text-success'}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}
