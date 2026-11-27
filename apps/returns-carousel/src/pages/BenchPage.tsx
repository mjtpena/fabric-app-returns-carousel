import { useCallback, useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  DataState,
  Dialog,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { gradeAndDispositionReturn, loadReturnsSnapshot, receiveReturnItem } from '../domain/returns';
import { rankOptions } from '../domain/rules';
import {
  CATEGORY_LABELS,
  DISPOSITION_LABELS,
  REASON_LABELS,
  RETURN_CATEGORIES,
  type DispositionKind,
  type ReturnCategory,
  type ReturnGrade,
  type ReturnReason,
  type Schema,
} from '../model';

const GRADES: Array<{ grade: ReturnGrade; label: string; desc: string }> = [
  { grade: 'A', label: 'Grade A (0.90×)', desc: 'As new, sealed or unused' },
  { grade: 'B', label: 'Grade B (0.70×)', desc: 'Open box, complete' },
  { grade: 'C', label: 'Grade C (0.45×)', desc: 'Cosmetic wear or needs refurb' },
  { grade: 'D', label: 'Grade D (0.00× / 8% parts)', desc: 'Not working / damaged' },
];

export function BenchPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);

  const ungraded = useMemo(
    () => (state.data?.views ?? []).filter((v) => v.item.status === 'received'),
    [state.data],
  );

  const [selectedId, setSelectedId] = useState('');
  const [grade, setGrade] = useState<ReturnGrade>('A');
  const [overrideReason, setOverrideReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Receive new return dialog
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [newRma, setNewRma] = useState('RMA-4201');
  const [newSku, setNewSku] = useState('TOY-950');
  const [newName, setNewName] = useState('Cedar Train Car Set');
  const [newCat, setNewCat] = useState<ReturnCategory>('toys');
  const [newCost, setNewCost] = useState('28');
  const [newPrice, setNewPrice] = useState('64');
  const [newReason, setNewReason] = useState<ReturnReason>('changed-mind');
  const [newSealed, setNewSealed] = useState(true);

  const activeId = selectedId || ungraded[0]?.item.id || '';
  const activeView = ungraded.find((v) => v.item.id === activeId) ?? ungraded[0] ?? null;

  const ranked = useMemo(() => {
    if (!activeView || !state.data) return null;
    return rankOptions(activeView.item, grade, state.data.bids, state.data.now);
  }, [activeView, grade, state.data]);

  const handleApplyDisposition = async (disposition: DispositionKind) => {
    if (!activeView || !me) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await gradeAndDispositionReturn(
        store,
        me,
        activeView.item.id,
        grade,
        disposition,
        overrideReason,
      );
      setNotice(
        updated.status === 'graded'
          ? `${updated.rmaRef} routed to Approvals (write-off > $150).`
          : `${updated.rmaRef} swept to ${DISPOSITION_LABELS[disposition]} ($${(updated.recovered ?? 0).toFixed(2)}).`,
      );
      setOverrideReason('');
      setSelectedId('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grade item.');
    } finally {
      setBusy(false);
    }
  };

  const handleReceive = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const created = await receiveReturnItem(store, me, {
        rmaRef: newRma,
        sku: newSku,
        name: newName,
        category: newCat,
        unitCost: Number(newCost),
        originalPrice: Number(newPrice),
        reason: newReason,
        sealed: newSealed,
      });
      setReceiveOpen(false);
      setSelectedId(created.id);
      setNotice(`Received ${created.rmaRef} onto the carousel.`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to receive return.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grading bench"
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setReceiveOpen(true)}>
            Receive return
          </Button>
        }
      />

      {error && <InlineError error={error} />}
      {notice && <Callout tone="ok" title={notice} />}

      <DataState state={state}>
        {(snap) => (
          <div className="space-y-6">
            <StatStrip>
              <Stat label="Awaiting grade" value={String(ungraded.length)} />
              <Stat label="Aged >14 days" value={String(snap.views.filter((v) => v.aged).length)} tone="bad" />
              <Stat label="Holding cost accrued" value={`$${snap.totalHoldingCost.toFixed(2)}`} tone="warn" />
            </StatStrip>

            {activeView && ranked ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
                <Card className="space-y-4 p-4">
                  <Field label="Select parcel on belt" htmlFor="bench-parcel">
                    <Select
                      id="bench-parcel"
                      value={activeView.item.id}
                      onChange={(e) => {
                        setSelectedId(e.target.value);
                        setNotice(null);
                      }}
                    >
                      {ungraded.map((v) => (
                        <option key={v.item.id} value={v.item.id}>
                          {v.item.rmaRef} — {v.item.name} ({CATEGORY_LABELS[v.item.category]})
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={activeView.item.sealed ? 'ok' : 'warn'}>
                      {activeView.item.sealed ? 'Factory sealed' : 'Opened'}
                    </Badge>
                    <Badge tone="neutral">{REASON_LABELS[activeView.item.reason]}</Badge>
                    {activeView.aged && <Badge tone="bad">{activeView.ageDays}d aged</Badge>}
                  </div>

                  <dl className="grid grid-cols-2 gap-2 border-y border-line py-3 font-mono text-xs">
                    <dt className="text-muted">Retail price</dt>
                    <dd className="text-right text-fg">${activeView.item.originalPrice.toFixed(2)}</dd>
                    <dt className="text-muted">Unit cost</dt>
                    <dd className="text-right text-fg">${activeView.item.unitCost.toFixed(2)}</dd>
                    <dt className="text-muted">Age / holding</dt>
                    <dd className="text-right text-fg">
                      {activeView.ageDays}d · ${activeView.holdingCost.toFixed(2)}
                    </dd>
                  </dl>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-fg">Condition grade</div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {GRADES.map((g) => (
                        <button
                          key={g.grade}
                          type="button"
                          onClick={() => setGrade(g.grade)}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                            grade === g.grade
                              ? 'border-accent-9 bg-accent-3 text-fg'
                              : 'border-line bg-surface text-muted hover:border-accent-8'
                          }`}
                        >
                          <span className="font-semibold text-fg">{g.label}</span>
                          <span>{g.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <Field label="Override note (optional)" htmlFor="override-reason">
                    <Input
                      id="override-reason"
                      placeholder="Only needed if picking below #1"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </Field>
                </Card>

                <div className="space-y-4">
                  <Section title="Ranked disposition options (net recovery)">
                    <TableWrap>
                      <Table>
                        <thead>
                          <Tr>
                            <Th>Rank</Th>
                            <Th>Disposition</Th>
                            <Th>Arithmetic breakdown</Th>
                            <Th numeric>Net value</Th>
                            <Th />
                          </Tr>
                        </thead>
                        <tbody>
                          {ranked.options.map((opt, idx) => (
                            <Tr key={opt.disposition}>
                              <Td className="font-mono font-semibold">#{idx + 1}</Td>
                              <Td>
                                <span className="font-semibold text-fg">{DISPOSITION_LABELS[opt.disposition]}</span>
                                {idx === 0 && (
                                  <Badge tone="ok" className="ml-2">
                                    Optimal
                                  </Badge>
                                )}
                              </Td>
                              <Td className="font-mono text-xs text-muted">{opt.formula}</Td>
                              <Td numeric className={opt.netValue < 0 ? 'font-semibold text-bad' : 'font-semibold text-fg'}>
                                ${opt.netValue.toFixed(2)}
                              </Td>
                              <Td>
                                <Button
                                  size="sm"
                                  variant={idx === 0 ? 'primary' : 'secondary'}
                                  icon={<Check className="h-3.5 w-3.5" />}
                                  disabled={busy}
                                  onClick={() => handleApplyDisposition(opt.disposition)}
                                >
                                  Pick
                                </Button>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  </Section>

                  {ranked.blocked.length > 0 && (
                    <Callout tone="warn" title="Hard safety rules applied first">
                      <ul className="list-disc space-y-0.5 pl-4 text-xs">
                        {ranked.blocked.map((b) => (
                          <li key={b.disposition}>
                            <strong>{DISPOSITION_LABELS[b.disposition]}</strong>: {b.reason}
                          </li>
                        ))}
                      </ul>
                    </Callout>
                  )}
                </div>
              </div>
            ) : (
              <Callout tone="ok" title="Belt clear">
                Every received return has been graded and routed.
              </Callout>
            )}
          </div>
        )}
      </DataState>

      <Dialog open={receiveOpen} onClose={() => setReceiveOpen(false)} title="Receive customer return">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="RMA ref" htmlFor="r-rma">
            <Input id="r-rma" value={newRma} onChange={(e) => setNewRma(e.target.value)} />
          </Field>
          <Field label="SKU" htmlFor="r-sku">
            <Input id="r-sku" value={newSku} onChange={(e) => setNewSku(e.target.value)} />
          </Field>
          <Field label="Item name" htmlFor="r-name">
            <Input id="r-name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </Field>
          <Field label="Category" htmlFor="r-cat">
            <Select id="r-cat" value={newCat} onChange={(e) => setNewCat(e.target.value as ReturnCategory)}>
              {RETURN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Unit cost ($)" htmlFor="r-cost">
            <Input id="r-cost" type="number" value={newCost} onChange={(e) => setNewCost(e.target.value)} />
          </Field>
          <Field label="Original price ($)" htmlFor="r-price">
            <Input id="r-price" type="number" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
          </Field>
          <Field label="Return reason" htmlFor="r-reason">
            <Select id="r-reason" value={newReason} onChange={(e) => setNewReason(e.target.value as ReturnReason)}>
              {Object.entries(REASON_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end pb-1">
            <Checkbox checked={newSealed} onChange={setNewSealed} label="Factory sealed" />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setReceiveOpen(false)}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={handleReceive}>
            Add to carousel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
