import { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { Badge, Button, FloatingPanel, IconButton } from '@x10/shared/ui';

import type { ReturnView } from '../domain/returns';
import { rankOptions } from '../domain/rules';
import {
  CATEGORY_LABELS,
  DISPOSITION_LABELS,
  REASON_LABELS,
  type Bid,
  type DispositionKind,
  type ReturnGrade,
} from '../model';

export interface ParcelInspectorProps {
  view: ReturnView;
  bids: Bid[];
  now: Date;
  busy: boolean;
  onGrade(grade: ReturnGrade, disposition: DispositionKind): void;
  onClose(): void;
}

const GRADES: ReturnGrade[] = ['A', 'B', 'C', 'D'];

export function ParcelInspector({ view, bids, now, busy, onGrade, onClose }: ParcelInspectorProps) {
  const [grade, setGrade] = useState<ReturnGrade>(view.item.grade ?? (view.item.sealed ? 'A' : 'B'));
  const ranked = rankOptions(view.item, grade, bids, now);
  const canGrade = view.item.status === 'received' || view.item.status === 'graded';

  return (
    <FloatingPanel className="pointer-events-auto w-80 space-y-2.5 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono text-[11px] text-muted">
            {view.item.rmaRef} · {CATEGORY_LABELS[view.item.category]}
          </div>
          <div className="font-semibold text-fg">{view.item.name}</div>
        </div>
        <IconButton label="Close parcel inspector" icon={<X className="h-3.5 w-3.5" />} size="sm" onClick={onClose} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge tone={view.item.sealed ? 'ok' : 'warn'}>{view.item.sealed ? 'Sealed' : 'Opened'}</Badge>
        <Badge tone="neutral">{REASON_LABELS[view.item.reason]}</Badge>
        {view.aged && <Badge tone="bad">{view.ageDays}d aged</Badge>}
      </div>

      {canGrade && (
        <div className="space-y-2 border-t border-line pt-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-muted">Grade</span>
            <div className="flex gap-1">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`h-7 w-7 rounded-md border font-mono text-xs font-semibold transition ${
                    grade === g
                      ? 'border-accent-9 bg-accent-9 text-white'
                      : 'border-line bg-surface text-fg hover:border-accent-8'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            {ranked.options.slice(0, 3).map((opt, idx) => (
              <div
                key={opt.disposition}
                className={`flex items-center justify-between rounded-md border px-2 py-1 ${
                  idx === 0 ? 'border-accent-8 bg-accent-3/60' : 'border-line bg-surface/60'
                }`}
              >
                <div>
                  <div className="font-medium text-fg">{DISPOSITION_LABELS[opt.disposition]}</div>
                  <div className="text-[10px] text-muted">{opt.formula}</div>
                </div>
                <span className={`font-mono font-semibold ${opt.netValue < 0 ? 'text-bad' : 'text-fg'}`}>
                  ${opt.netValue.toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <Button
            size="sm"
            className="w-full"
            disabled={busy}
            icon={<ArrowRight className="h-3.5 w-3.5" />}
            onClick={() => onGrade(grade, ranked.recommended.disposition)}
          >
            Sweep to {DISPOSITION_LABELS[ranked.recommended.disposition]} (${ranked.recommended.netValue.toFixed(2)})
          </Button>
        </div>
      )}
    </FloatingPanel>
  );
}
