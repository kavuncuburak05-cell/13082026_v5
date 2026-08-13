import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export function OutputPanel({ data, ok }: { data: string | null; ok?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  if (!data) return null;

  const borderColor = ok === true
    ? 'border-[#6a9f7c]/45'
    : ok === false
      ? 'border-[#c17b7b]/50'
      : 'border-[#2e2e28]';

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 text-xs text-[#8a877c] hover:text-[#e8e6e1] font-medium mb-1 transition-colors"
      >
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        API Yaniti
      </button>
      {expanded && (
        <pre className={`bg-[#121210] text-[#b5b3a8] p-4 rounded-sm overflow-auto max-h-[220px] text-xs font-mono whitespace-pre-wrap break-all border ${borderColor}`}>
          {data}
        </pre>
      )}
    </div>
  );
}

export function StepBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-[#2e2e28] text-[#8a877c] rounded-sm ml-2">
      {label}
    </span>
  );
}

export function SectionCard({
  step,
  title,
  badge,
  children,
  defaultOpen = false,
}: {
  step: string;
  title: string;
  badge?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-[#1c1c18] border border-[#2e2e28] rounded-sm shadow-[0_12px_40px_rgba(0,0,0,0.35)] relative">
      <div className="absolute -top-2.5 left-5">
        <span className="bg-[#e07a5f] text-[#121210] text-[10px] font-bold tracking-wider px-2.5 py-0.5 rounded-sm uppercase">
          {step}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 pt-5 hover:bg-[#242420] transition-colors"
      >
        <div className="flex items-center gap-3">
          <h3 className="font-['Fraunces',Georgia,serif] text-lg font-semibold text-[#e8e6e1]">{title}</h3>
          {badge && <StepBadge label={badge} />}
        </div>
        {open ? <ChevronUp className="w-5 h-5 text-[#8a877c]" /> : <ChevronDown className="w-5 h-5 text-[#8a877c]" />}
      </button>
      {open && <div className="px-5 pb-5 border-t border-[#2e2e28] pt-4">{children}</div>}
    </div>
  );
}

export function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-medium text-[#8a877c] mb-1">
      {children}
    </label>
  );
}

export function Input({
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  disabled,
  min,
  step,
  maxLength,
  className = '',
}: {
  id?: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  min?: string;
  step?: string;
  maxLength?: number;
  className?: string;
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      min={min}
      step={step}
      maxLength={maxLength}
      className={`w-full px-3 py-2 border border-[#2e2e28] rounded-sm bg-[#121210] text-[#e8e6e1] text-sm font-['DM_Sans',system-ui,sans-serif] focus:outline-2 focus:outline-[#e07a5f] focus:outline-offset-1 disabled:opacity-50 disabled:bg-[#1c1c18] placeholder:text-[#5a584f] ${className}`}
    />
  );
}

export function Select({
  id,
  value,
  onChange,
  options,
  disabled,
  className = '',
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`w-full px-3 py-2 border border-[#2e2e28] rounded-sm bg-[#121210] text-[#e8e6e1] text-sm focus:outline-2 focus:outline-[#e07a5f] focus:outline-offset-1 disabled:opacity-50 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function Textarea({
  id,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full px-3 py-2 border border-[#2e2e28] rounded-sm bg-[#121210] text-[#e8e6e1] text-sm focus:outline-2 focus:outline-[#e07a5f] focus:outline-offset-1 resize-y min-h-[4rem] placeholder:text-[#5a584f]"
    />
  );
}

export function PrimaryButton({
  onClick,
  disabled,
  loading,
  children,
  className = '',
}: {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`px-5 py-2.5 bg-[#e07a5f] text-[#121210] rounded-sm text-sm font-semibold hover:bg-[#c4614a] active:scale-[0.98] transition-all disabled:opacity-45 disabled:cursor-not-allowed disabled:transform-none ${className}`}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <span className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-[#121210]" />
          Isleniyor...
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export function DangerButton({
  onClick,
  disabled,
  loading,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="px-5 py-2.5 border border-[#c17b7b] text-[#c17b7b] rounded-sm text-sm font-semibold hover:bg-[rgba(193,123,123,0.15)] hover:text-[#e0a0a0] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
    >
      {loading ? 'Isleniyor...' : children}
    </button>
  );
}

export function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="font-['Fraunces',Georgia,serif] text-base font-semibold text-[#8a877c] mt-5 mb-2">
      {children}
    </h4>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-[#8a877c] mt-1 leading-relaxed">{children}</p>;
}

export function Callout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[rgba(224,122,95,0.1)] border border-[#2e2e28] rounded-sm p-3.5 text-sm text-[#e8e6e1] mb-4 leading-relaxed">
      {children}
    </div>
  );
}

export function ReadonlyBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-sm text-[#8a877c] bg-[#121210] px-3 py-2.5 rounded-sm border border-dashed border-[#2e2e28] break-all min-h-[2.5rem]">
      {children}
    </div>
  );
}

export function RefBadge({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="mt-3">
      <ReadonlyBox>
        <strong className="text-[#6a9f7c] font-semibold">{label}</strong>{' '}
        <code className="text-[#8a877c]">{value}</code>
      </ReadonlyBox>
    </div>
  );
}

export function PayLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block mt-3 text-[#e07a5f] font-semibold no-underline border-b border-[#c4614a] hover:text-[#f0a090] transition-colors"
    >
      {children}
    </a>
  );
}
