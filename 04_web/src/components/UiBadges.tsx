"use client";

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_TONES = [
  "bg-[#EEF2EF] text-[#1E3A2F] border-[#D6E0D9]",
  "bg-[#F5F5F4] text-[#44403C] border-[#E7E5E4]",
  "bg-amber-50 text-amber-900 border-amber-200/80",
  "bg-slate-100 text-slate-800 border-slate-200",
];

export function ClientAvatar({ name }: { name: string }) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_TONES.length;
  }
  const tone = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tracking-tight ${tone}`}
    >
      {getInitials(name)}
    </span>
  );
}

const ESTADO_CONFIG: Record<
  string,
  { pill: string; dot: string }
> = {
  Completada: {
    pill: "border-emerald-200 bg-emerald-50/80 text-emerald-800",
    dot: "bg-emerald-600",
  },
  Reservada: {
    pill: "border-amber-200 bg-amber-50/90 text-amber-800",
    dot: "bg-amber-500",
  },
  Reprogramada: {
    pill: "border-slate-200 bg-slate-100 text-slate-700",
    dot: "bg-slate-500",
  },
  Ausente: {
    pill: "border-amber-300 bg-amber-50 text-amber-900",
    dot: "bg-amber-600",
  },
  Cancelada: {
    pill: "border-[#E7E5E4] bg-[#FAFAF9] text-[#78716C]",
    dot: "bg-[#A8A29E]",
  },
};

export function StatusPill({ estado }: { estado: string }) {
  const cfg = ESTADO_CONFIG[estado] ?? {
    pill: "border-[#E7E5E4] bg-[#FAFAF9] text-[#78716C]",
    dot: "bg-[#A8A29E]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{estado}</span>
    </span>
  );
}

export function ModalityBadge({ modalidad }: { modalidad: string }) {
  const isOnline = modalidad === "Online";
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
        isOnline
          ? "border-sky-200 bg-sky-50 text-sky-800"
          : "border-[#E7E5E4] bg-[#FAFAF9] text-[#57534E]"
      }`}
    >
      {modalidad}
    </span>
  );
}
