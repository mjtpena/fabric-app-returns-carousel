import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { AdminOnly, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  Dialog,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { createBid, loadReturnsSnapshot } from '../domain/returns';
import { CATEGORY_LABELS, RETURN_CATEGORIES, type ReturnCategory, type Schema } from '../model';

export function BidSheetPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);

  const [addOpen, setAddOpen] = useState(false);
  const [category, setCategory] = useState<ReturnCategory>('home');
  const [buyer, setBuyer] = useState('Hearthside Surplus');
  const [cents, setCents] = useState('0.31');
  const [daysValid, setDaysValid] = useState('14');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateBid = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const validUntil = new Date(Date.now() + Math.max(1, Number(daysValid)) * 86_400_000).toISOString();
      await createBid(store, me, {
        category,
        buyer,
        centsOnDollar: Number(cents),
        validUntil,
      });
      setAddOpen(false);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save bid.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bid sheet"
        actions={
          <AdminOnly>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
              Add bid
            </Button>
          </AdminOnly>
        }
      />

      {error && <InlineError error={error} />}

      <DataState state={state}>
        {(snap) => (
          <div className="space-y-6">
            <StatStrip>
              <Stat label="Standing buyer bids" value={String(snap.bids.length)} />
              <Stat
                label="Expiring within 48 h"
                value={String(snap.expiringBids.length)}
                tone={snap.expiringBids.length > 0 ? 'warn' : 'ok'}
              />
            </StatStrip>

            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Category</Th>
                    <Th>Buyer</Th>
                    <Th numeric>Cents on dollar</Th>
                    <Th>Valid until</Th>
                    <Th>Status</Th>
                  </Tr>
                </thead>
                <tbody>
                  {snap.bids.map((b) => {
                    const hrsLeft = Math.round((new Date(b.validUntil).getTime() - snap.now.getTime()) / 3_600_000);
                    const expiring = hrsLeft >= 0 && hrsLeft <= 48;
                    const expired = hrsLeft < 0;
                    return (
                      <Tr key={b.id}>
                        <Td className="font-semibold text-fg">{CATEGORY_LABELS[b.category]}</Td>
                        <Td>{b.buyer}</Td>
                        <Td numeric className="font-semibold">
                          {Math.round(b.centsOnDollar * 100)}¢
                        </Td>
                        <Td className="font-mono text-xs">{b.validUntil.slice(0, 10)}</Td>
                        <Td>
                          <Badge tone={expired ? 'bad' : expiring ? 'warn' : 'ok'}>
                            {expired ? 'Expired' : expiring ? `${hrsLeft}h left` : 'Active'}
                          </Badge>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          </div>
        )}
      </DataState>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add liquidation buyer bid">
        <div className="space-y-3">
          <Field label="Category" htmlFor="b-cat">
            <Select id="b-cat" value={category} onChange={(e) => setCategory(e.target.value as ReturnCategory)}>
              {RETURN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Buyer" htmlFor="b-buyer">
            <Input id="b-buyer" value={buyer} onChange={(e) => setBuyer(e.target.value)} />
          </Field>
          <Field label="Cents on the dollar (0.01–1.00)" htmlFor="b-cents">
            <Input id="b-cents" type="number" step="0.01" value={cents} onChange={(e) => setCents(e.target.value)} />
          </Field>
          <Field label="Valid for (days)" htmlFor="b-days">
            <Input id="b-days" type="number" value={daysValid} onChange={(e) => setDaysValid(e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setAddOpen(false)}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={handleCreateBid}>
            Save bid
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
