import { useCallback } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import { SimpleBarChart } from '@x10/shared/charts';
import { Badge, DataState, PageHeader, Section, Stat, StatStrip, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import { loadReturnsSnapshot } from '../domain/returns';
import type { Schema } from '../model';

export function RecoveryLedgerPage() {
  const { store } = useApp<Schema>();
  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);

  return (
    <div className="space-y-6">
      <PageHeader title="Recovery ledger" />

      <DataState state={state}>
        {(snap) => (
          <div className="space-y-6">
            <StatStrip>
              <Stat label="Sorted returns" value={String(snap.totalDispositionedCount)} />
              <Stat
                label="Total recovered"
                value={`$${snap.totalRecovered.toFixed(2)}`}
                data-testid="ledger-total-recovered"
              />
              <Stat label="Recovery rate (Σ rec ÷ Σ cost)" value={`${snap.recoveryRatePct}%`} />
              <Stat label="Accrued holding cost" value={`$${snap.totalHoldingCost.toFixed(2)}`} tone="warn" />
            </StatStrip>

            <Section title="Chute bin totals">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Chute bin</Th>
                      <Th numeric>Parcels</Th>
                      <Th numeric>Unit cost</Th>
                      <Th numeric>Net recovered</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {snap.bins.map((b) => (
                      <Tr key={b.bin}>
                        <Td className="font-semibold text-fg">{b.label}</Td>
                        <Td numeric data-testid={`ledger-count-${b.bin}`}>
                          {b.count}
                        </Td>
                        <Td numeric>${b.unitCostTotal.toFixed(2)}</Td>
                        <Td numeric className="font-semibold" data-testid={`ledger-recovered-${b.bin}`}>
                          ${b.recoveredTotal.toFixed(2)}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <Section title="Recovered value by chute ($)">
              <SimpleBarChart
                title="Net recovery by chute bin"
                summary={`$${snap.totalRecovered.toFixed(2)} recovered across 4 chutes`}
                height={240}
                data={snap.bins as unknown as Record<string, unknown>[]}
                xKey="label"
                series={[
                  { key: 'recoveredTotal', label: 'Recovered ($)' },
                  { key: 'unitCostTotal', label: 'Unit cost ($)' },
                ]}
              />
            </Section>

            <Section title="Append-only disposition audit trail">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Timestamp</Th>
                      <Th>Actor</Th>
                      <Th>Transition</Th>
                      <Th>Note</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {snap.logs.slice(0, 20).map((log) => (
                      <Tr key={log.id}>
                        <Td className="font-mono text-xs text-muted">{log.at.slice(0, 16).replace('T', ' ')}</Td>
                        <Td className="font-mono text-xs">{log.bySub}</Td>
                        <Td>
                          <Badge tone="neutral">
                            {log.fromStatus} → {log.toStatus}
                          </Badge>
                        </Td>
                        <Td className="text-xs text-muted">{log.note ?? '—'}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          </div>
        )}
      </DataState>
    </div>
  );
}
