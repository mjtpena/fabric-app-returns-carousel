import { useCallback, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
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

import { WRITE_OFF_LIMIT } from '../domain/config';
import { approveWriteOff, loadReturnsSnapshot } from '../domain/returns';
import { CATEGORY_LABELS, DISPOSITION_LABELS, type Schema } from '../model';

export function ApprovalsPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleApprove = async (itemId: string, rmaRef: string) => {
    if (!me) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await approveWriteOff(store, me, itemId);
      setNotice(`Approved write-off for ${rmaRef}.`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve write-off.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Write-off approvals" />
      {error && <InlineError error={error} />}
      {notice && <Callout tone="ok" title={notice} />}

      <DataState state={state}>
        {(snap) => {
          const pending = snap.views.filter((v) => v.awaitingApproval);
          const pendingCost = pending.reduce((a, v) => a + v.item.unitCost, 0);

          return (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Pending write-offs" value={String(pending.length)} tone={pending.length > 0 ? 'warn' : 'ok'} />
                <Stat label="Approval threshold" value={`>$${WRITE_OFF_LIMIT}`} />
                <Stat label="Cost awaiting sign-off" value={`$${pendingCost.toFixed(2)}`} />
              </StatStrip>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>RMA</Th>
                      <Th>Item</Th>
                      <Th>Category</Th>
                      <Th>Proposed</Th>
                      <Th numeric>Unit cost</Th>
                      <Th>Graded by</Th>
                      <Th />
                    </Tr>
                  </thead>
                  <tbody>
                    {pending.map((v) => {
                      const samePerson = me?.sub === v.item.gradedBy;
                      return (
                        <Tr key={v.item.id}>
                          <Td className="font-mono font-medium">{v.item.rmaRef}</Td>
                          <Td>{v.item.name}</Td>
                          <Td>{CATEGORY_LABELS[v.item.category]}</Td>
                          <Td>
                            <Badge tone="warn">
                              {v.item.disposition ? DISPOSITION_LABELS[v.item.disposition] : '—'}
                            </Badge>
                          </Td>
                          <Td numeric className="font-semibold">
                            ${v.item.unitCost.toFixed(2)}
                          </Td>
                          <Td className="font-mono text-xs text-muted">{v.item.gradedBy ?? '—'}</Td>
                          <Td>
                            {samePerson ? (
                              <Badge tone="bad">Grader cannot self-approve</Badge>
                            ) : (
                              <Button
                                size="sm"
                                icon={<ShieldCheck className="h-3.5 w-3.5" />}
                                disabled={busy || !me?.isAdmin}
                                onClick={() => handleApprove(v.item.id, v.item.rmaRef)}
                              >
                                Approve write-off
                              </Button>
                            )}
                          </Td>
                        </Tr>
                      );
                    })}
                    {pending.length === 0 && (
                      <Tr>
                        <Td colSpan={7} className="text-center text-muted">
                          No write-offs over ${WRITE_OFF_LIMIT} awaiting approval.
                        </Td>
                      </Tr>
                    )}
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
