import type { ReactNode } from 'react';

function Root({ children }: { children: ReactNode }) {
  return (
    <article className="rounded-2xl bg-white border border-[#b3d7ff] shadow-[0_8px_24px_-12px_rgba(0,31,77,0.16)] overflow-hidden">
      {children}
    </article>
  );
}

function Header({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 py-5 sm:px-6 sm:py-6 border-b border-[#e0f0ff] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      {children}
    </div>
  );
}

function TelemetryRow({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#e0f0ff] border-b border-[#e0f0ff] bg-[#eef6ff]/55">
      {children}
    </dl>
  );
}

function TelemetryItem({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail: string;
}) {
  return (
    <div className="px-5 py-4 sm:px-6 min-w-0">
      <dt className="text-xs font-medium text-[#00509e]">{label}</dt>
      <dd className="mt-1.5 text-lg font-bold tracking-tight text-[#001f4d] tabular-nums truncate">
        {value}
      </dd>
      <p className="mt-0.5 text-xs text-[#003d80] truncate">{detail}</p>
    </div>
  );
}

function Body({ children }: { children: ReactNode }) {
  return <div className="px-5 py-5 sm:px-6">{children}</div>;
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 py-4 sm:px-6 border-t border-[#e0f0ff] bg-[#eef6ff]/40 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {children}
    </div>
  );
}

export const WorkspacePanel = {
  Root,
  Header,
  TelemetryRow,
  TelemetryItem,
  Body,
  Footer,
};
