import { useState } from 'react';
import { Badge, FilterSelect, SearchInput, Stat, StatStrip, Table, TableWrap, Td, Th, Toolbar, Tr } from '@x10/shared/ui';

import type { ReturnView } from '../domain/returns';
import type { BinTotals } from '../domain/rules';
import { CATEGORY_LABELS, DISPOSITION_LABELS, RETURN_CATEGORIES } from '../model';

export interface CarouselListProps {
  views: ReturnView[];
  bins: BinTotals[];
  totalRecovered: number;
  recoveryRatePct: number;
  onSelectItem(itemId: string): void;
}

export function CarouselList({
  views,
  bins,
  totalRecovered,
  recoveryRatePct,
  onSelectItem,
}: CarouselListProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = views.filter((v) => {
    if (categoryFilter !== 'all' && v.item.category !== categoryFilter) return false;
    if (statusFilter !== 'all' && v.item.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      if (
        !v.item.rmaRef.toLowerCase().includes(q) &&
        !v.item.name.toLowerCase().includes(q) &&
        !v.item.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4" data-testid="carousel-list">
      <StatStrip>
        {bins.map((b) => (
          <Stat
            key={b.bin}
            label={`${b.label} (${b.count})`}
            value={<span data-testid={`list-bin-${b.bin}`}>${b.recoveredTotal.toFixed(2)}</span>}
          />
        ))}
        <Stat
          label="Total recovered"
          value={<span data-testid="list-total-recovered">${totalRecovered.toFixed(2)} ({recoveryRatePct}%)</span>}
        />
      </StatStrip>

      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Search RMA, SKU, or item name" />
        <FilterSelect
          label="Category"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: 'all', label: 'All categories' },
            ...RETURN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] })),
          ]}
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'received', label: 'Received' },
            { value: 'graded', label: 'Graded' },
            { value: 'dispositioned', label: 'Dispositioned' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
      </Toolbar>

      <TableWrap>
        <Table>
          <thead>
            <Tr>
              <Th>RMA</Th>
              <Th>Item</Th>
              <Th>Category</Th>
              <Th>Status</Th>
              <Th numeric>Age</Th>
              <Th numeric>Cost</Th>
              <Th>Disposition</Th>
              <Th numeric>Net recovery</Th>
            </Tr>
          </thead>
          <tbody>
            {filtered.map((v) => {
              const disp = v.item.disposition ?? v.previewRank.recommended.disposition;
              const rec = v.item.recovered ?? v.previewRank.recommended.netValue;
              return (
                <Tr
                  key={v.item.id}
                  onClick={() => onSelectItem(v.item.id)}
                  className="cursor-pointer hover:bg-accent-3/40"
                >
                  <Td className="font-mono font-medium text-fg">{v.item.rmaRef}</Td>
                  <Td>
                    <div className="font-medium text-fg">{v.item.name}</div>
                    <div className="text-xs text-muted">{v.item.sealed ? 'Sealed' : 'Opened'}</div>
                  </Td>
                  <Td>{CATEGORY_LABELS[v.item.category]}</Td>
                  <Td>
                    <Badge tone={v.awaitingApproval ? 'warn' : v.item.status === 'received' ? 'info' : 'ok'}>
                      {v.awaitingApproval ? 'Approval' : v.item.status}
                    </Badge>
                  </Td>
                  <Td numeric className={v.aged ? 'font-semibold text-bad' : ''}>
                    {v.ageDays}d
                  </Td>
                  <Td numeric>${v.item.unitCost.toFixed(2)}</Td>
                  <Td>
                    <Badge tone={v.item.disposition ? 'ok' : 'neutral'}>
                      {DISPOSITION_LABELS[disp]}
                      {!v.item.disposition ? ' (est)' : ''}
                    </Badge>
                  </Td>
                  <Td numeric className={rec < 0 ? 'text-bad' : 'font-semibold text-fg'}>
                    ${rec.toFixed(2)}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
