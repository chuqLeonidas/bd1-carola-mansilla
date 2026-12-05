"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { DbApiError } from "@/lib/api-client";

interface DbErrorAlertProps {
  error: DbApiError | Error | string | null;
  onClose?: () => void;
}

export function DbErrorAlert({ error, onClose }: DbErrorAlertProps) {
  if (!error) return null;

  const message = typeof error === "string" ? error : error.message;
  const dbErr = error instanceof DbApiError ? error : null;

  return (
    <div
      role="alert"
      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-900 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <div className="space-y-1 text-sm">
            <p className="font-medium text-red-900">
              No se pudo completar la operación
            </p>
            <p className="font-mono text-xs leading-relaxed text-red-800 break-words">
              {message}
            </p>
            {dbErr?.detail && (
              <p className="font-mono text-xs text-red-700 break-words">
                {dbErr.detail}
              </p>
            )}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar error"
            className="rounded p-1 text-red-700 hover:bg-red-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

interface SuccessBannerProps {
  message: string | null;
  onClose?: () => void;
}

export function SuccessBanner({ message, onClose }: SuccessBannerProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-sm text-emerald-950 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-emerald-700"
          aria-hidden="true"
        />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso"
          className="rounded p-1 text-emerald-700 hover:bg-emerald-100 transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
