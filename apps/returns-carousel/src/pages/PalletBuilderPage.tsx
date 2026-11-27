import { useCallback, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { closeLiquidationPallet, loadReturnsSnapshot } from '../domain/returns';
import { findBestValidBid } from '../domain/rules';
import { CATEGORY_LABELS, RETURN_CATEGORIES, type ReturnCategory, type Schema } from '../model';

export function PalletBuilderPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleClosePallet = async (cat: ReturnCategory) => {
    if (!me) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const count = await closeLiquidationPallet(store, me, cat);
      setNotice(`Closed ${CATEGORY_LABELS[cat]} liquidation pallet (${count} parcels).`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close pallet.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Pallet builder" />
      {error && <InlineError error={error} />}
      {notice && <Callout tone="ok" title={notice} />}

      <DataState state={state}>
        {(snap) => {
          const rows = RETURN_CATEGORIES.map((cat) => {
            const items = snap.items.filter(
              (i) => i.category === cat && i.status === 'dispositioned' && i.disposition === 'liquidate',
            );
            const retailTotal = items.reduce((a, i) => a + i.originalPrice, 0);
            const recoveredTotal = items.reduce((a, i) => a + (i.recovered ?? 0), 0);
            const bid = findBestValidBid(cat, snap.bids, snap.now);
            return { cat, items, retailTotal, recoveredTotal, bid };
          }).filter((r) => r.items.length > 0 || r.bid);

          const openCount = rows.reduce((a, r) => a + r.items.length, 0);
          const openValue = rows.reduce((a, r) => a + r.recoveredTotal, 0);

          return (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Open liquidation parcels" value={String(openCount)} />
                <Stat label="Estimated pallet recovery" value={`$${openValue.toFixed(2)}`} />
                <Stat label="Active buyer bids" value={String(snap.bids.length)} />
              </StatStrip>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Category</Th>
                      <Th>Active buyer bid</Th>
                      <Th numeric>Rate</Th>
                      <Th numeric>Open parcels</Th>
                      <Th numeric>Retail value</Th>
                      <Th numeric>Net pallet recovery</Th>
                      <Th />
                    </Tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <Tr key={r.cat}>
                        <Td className="font-semibold text-fg">{CATEGORY_LABELS[r.cat]}</Td>
                        <Td>{r.bid ? r.bid.buyer : <Badge tone="neutral">No active bid</Badge>}</Td>
                        <Td numeric>{r.bid ? `${Math.round(r.bid.centsOnDollar * 100)}¢` : '—'}</Td>
                        <Td numeric>{r.items.length}</Td>
                        <Td numeric>${r.retailTotal.toFixed(2)}</Td>
                        <Td numeric className="font-semibold text-fg">
                          ${r.recoveredTotal.toFixed(2)}
                        </Td>
                        <Td>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<PackageCheck className="h-3.5 w-3.5" />}
                            disabled={busy || r.items.length === 0}
                            onClick={() => handleClosePallet(r.cat)}
                          >
                            Close pallet
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          );
        }}
      </DataState>
    </div>
  );
}
