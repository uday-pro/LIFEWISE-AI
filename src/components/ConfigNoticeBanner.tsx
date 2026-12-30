import React from 'react';
import { AlertCircle, ExternalLink } from 'lucide-react';

interface ConfigNoticeBannerProps {
  title?: string;
  message: string;
  compact?: boolean;
}

export const ConfigNoticeBanner: React.FC<ConfigNoticeBannerProps> = ({
  title = 'Backend Setup Required',
  message,
  compact = false,
}) => (
  <div
    className={`rounded-2xl border border-amber-300/35 bg-amber-500/10 text-amber-50 ${
      compact ? 'p-3 text-xs' : 'p-4 text-sm'
    } flex items-start gap-3`}
    role="status"
  >
    <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
    <div className="space-y-1 min-w-0">
      <p className="font-semibold text-amber-200">{title}</p>
      <p className="text-amber-50/85 leading-relaxed">{message}</p>
      {!compact && (
        <p className="text-xs text-amber-200/75 inline-flex items-center gap-1 pt-0.5">
          <span>See</span>
          <code className="px-1.5 py-0.5 rounded bg-black/30 text-amber-100">SUPABASE_SETUP.md</code>
          <ExternalLink className="w-3 h-3" />
        </p>
      )}
    </div>
  </div>
);
