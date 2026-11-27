import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Dialog,
  IconButton,
  InlineError,
  Kbd,
  Legend,
  LensBar,
  StageMessage,
  StagePage,
  TodayPanel,
  useHotkeys,
  useIsDesktop,
  useReducedMotion,
  useThemeColors,
  ViewAsSwitch,
  ViewToggle,
  supportsWebGL,
  type LegendItem,
  type LensOption,
} from '@x10/shared/ui';

import { CarouselList } from '../carousel/CarouselList';
import { ParcelInspector } from '../carousel/ParcelInspector';
import { buildCarouselPalette } from '../carousel/theme';
import { TurntableSvg } from '../carousel/TurntableSvg';
import { gradeAndDispositionReturn, loadReturnsSnapshot } from '../domain/returns';
import { dispositionToBin, type ChuteBin } from '../domain/rules';
import { buildTodayItems, type CarouselLens, type CarouselRole, type CarouselTodayItem } from '../domain/today';
import type { DispositionKind, ReturnGrade, Schema } from '../model';

const TurntableCanvas = lazy(() => import('../carousel/TurntableCanvas'));

const LENSES: LensOption<CarouselLens>[] = [
  { value: 'disposition', label: 'Disposition', description: 'Optimal chute bin: Restock, Refurbish, Salvage, Scrap' },
  { value: 'recovery', label: 'Net recovery', description: 'Expected net dollars recovered relative to unit cost' },
  { value: 'age', label: 'Age', description: 'Days on belt with scuffed-corner highlight past 14 days' },
  { value: 'category', label: 'Category', description: 'Parcel shape and colour by product family' },
  { value: 'grader', label: 'Grader', description: 'Claimed grader or unassigned on belt' },
];

const ROLES: { value: CarouselRole; label: string }[] = [
  { value: 'grader', label: 'Grader' },
  { value: 'lead', label: 'Returns lead' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const navigate = useNavigate();
  const colors = useThemeColors();
  const pal = useMemo(() => buildCarouselPalette(colors), [colors]);
  const reduced = useReducedMotion();
  const isDesktop = useIsDesktop();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<CarouselLens>('disposition');
  const [role, setRole] = useState<CarouselRole>('grader');
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const [sweepingBin, setSweepingBin] = useState<ChuteBin | null>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loader = useCallback(() => loadReturnsSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;
  const today = useMemo(() => (snapshot ? buildTodayItems(snapshot, role) : []), [snapshot, role]);

  const focusedView = useMemo(
    () => (focusItemId && snapshot ? snapshot.views.find((v) => v.item.id === focusItemId) ?? null : null),
    [snapshot, focusItemId],
  );

  // Respect ?nowebgl query flag and reduced-motion for the SVG fallback
  const forceSvg = typeof window !== 'undefined' && window.location.search.includes('nowebgl');
  const useCanvas = !forceSvg && supportsWebGL() && !reduced;

  useHotkeys({
    escape: () => {
      if (shortcutsOpen) setShortcutsOpen(false);
      else setFocusItemId(null);
    },
    'shift+?': () => setShortcutsOpen((o) => !o),
  });

  const legendItems = useMemo<LegendItem[]>(() => {
    switch (lens) {
      case 'disposition':
        return [
          { label: 'Restock', color: pal.binColors.restock, shape: 'dot' },
          { label: 'Refurbish', color: pal.binColors.refurbish, shape: 'dot' },
          { label: 'Salvage', color: pal.binColors.salvage, shape: 'dot' },
          { label: 'Scrap / Recycle', color: pal.binColors.scrap, shape: 'dot' },
        ];
      case 'recovery':
        return [
          { label: 'High (>90% cost)', color: pal.brassBright, shape: 'dot' },
          { label: 'Moderate', color: pal.info, shape: 'dot' },
          { label: 'Negative net', color: pal.bad, shape: 'dot' },
        ];
      case 'age':
        return [
          { label: 'Fresh (<8d)', color: pal.info, shape: 'dot' },
          { label: 'Aging (8–14d)', color: pal.warn, shape: 'dot' },
          { label: 'Aged (>14d scuffed)', color: pal.bad, shape: 'square' },
        ];
      case 'category':
        return [
          { label: 'Toys / Seasonal', color: pal.categoryColors.seasonal, shape: 'dot' },
          { label: 'Electronics', color: pal.categoryColors.electronics, shape: 'square' },
          { label: 'Food gift', color: pal.categoryColors['food-gift'], shape: 'ring' },
        ];
      case 'grader':
        return [
          { label: 'Returns manager', color: pal.brassBright, shape: 'dot' },
          { label: 'Bench grader', color: pal.info, shape: 'dot' },
          { label: 'Unassigned', color: pal.muted, shape: 'square' },
        ];
    }
  }, [lens, pal]);

  const handleTodaySelect = (item: CarouselTodayItem) => {
    setLens(item.targetLens);
    if (item.itemId) {
      setFocusItemId(item.itemId);
      if (view === 'list') setView('stage');
    } else if (item.route) {
      navigate(item.route);
    }
  };

  const handleQuickGrade = async (grade: ReturnGrade, disposition: DispositionKind) => {
    if (!focusedView || !me) return;
    setBusy(true);
    setActionError(null);
    const bin = dispositionToBin(disposition);
    setSweepingBin(bin);
    try {
      await gradeAndDispositionReturn(store, me, focusedView.item.id, grade, disposition);
      setFocusItemId(null);
      await state.reload();
      window.setTimeout(() => setSweepingBin(null), 1100);
    } catch (err) {
      setSweepingBin(null);
      setActionError(err instanceof Error ? err.message : 'Unable to grade return.');
    } finally {
      setBusy(false);
    }
  };

  const stageBg = `radial-gradient(ellipse at 44% 38%, ${pal.bgTop} 0%, ${pal.bgBottom} 100%)`;

  const stageNode =
    state.loading && !snapshot ? (
      <StageMessage title="Starting the sorting carousel…">Loading returns queue and active buyer bids.</StageMessage>
    ) : state.error ? (
      <StageMessage title="Unable to open the Sorting Turntable">{state.error.message}</StageMessage>
    ) : snapshot ? (
      <div className="relative h-full w-full">
        {useCanvas ? (
          <Suspense
            fallback={
              <TurntableSvg
                views={snapshot.views}
                bins={snapshot.bins}
                lens={lens}
                focusItemId={focusItemId}
                sweepingBin={sweepingBin}
                label="Sorting turntable — brass-and-oak returns carousel"
                onPickItem={setFocusItemId}
              />
            }
          >
            <TurntableCanvas
              views={snapshot.views}
              bins={snapshot.bins}
              lens={lens}
              focusItemId={focusItemId}
              sweepingBin={sweepingBin}
              reduced={reduced}
              shiftPx={isDesktop && sideOpen ? 320 : 0}
              label="Sorting turntable — rotating brass-and-oak returns carousel"
              onPickItem={setFocusItemId}
            />
          </Suspense>
        ) : (
          <TurntableSvg
            views={snapshot.views}
            bins={snapshot.bins}
            lens={lens}
            focusItemId={focusItemId}
            sweepingBin={sweepingBin}
            label="Sorting turntable — deterministic SVG returns carousel"
            onPickItem={setFocusItemId}
          />
        )}

        {actionError && (
          <div className="pointer-events-auto absolute left-4 top-24 z-20 max-w-sm">
            <InlineError error={actionError} />
          </div>
        )}

        {focusedView && (
          <div className="pointer-events-none absolute left-4 top-28 z-20 md:left-6">
            <ParcelInspector
              view={focusedView}
              bids={snapshot.bids}
              now={snapshot.now}
              busy={busy}
              onGrade={handleQuickGrade}
              onClose={() => setFocusItemId(null)}
            />
          </div>
        )}
      </div>
    ) : null;

  return (
    <>
      <StagePage
        label="The Sorting Turntable"
        view={view}
        title="The Sorting Turntable"
        meta={
          snapshot
            ? `${snapshot.items.length} returns · ${snapshot.totalDispositionedCount} sorted · $${snapshot.totalRecovered.toFixed(0)} recovered (${snapshot.recoveryRatePct}%)`
            : 'Loading carousel…'
        }
        background={stageBg}
        breadcrumb={[
          { label: 'Carousel', onClick: () => setFocusItemId(null) },
          { label: focusedView ? `${focusedView.item.rmaRef} · ${focusedView.item.name}` : 'All 4 chutes' },
        ]}
        topRight={
          <div className="flex items-center gap-1.5">
            <IconButton label="Keyboard shortcuts" icon={<HelpCircle className="h-4 w-4" />} size="sm" onClick={() => setShortcutsOpen(true)} />
            <ViewToggle value={view} onChange={setView} stageLabel="Carousel" listLabel="List" glass={view === 'stage'} />
          </div>
        }
        lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} glass />}
        legend={<Legend title={LENSES.find((l) => l.value === lens)?.label ?? 'Key'} items={legendItems} collapsible />}
        bottomRight={<ViewAsSwitch options={ROLES} value={role} onChange={setRole} glass />}
        sideOpen={sideOpen}
        onSideOpenChange={setSideOpen}
        sideCount={today.length}
        side={
          <TodayPanel
            bare
            title="Today"
            items={today}
            activeId={today.find((t) => t.itemId && t.itemId === focusItemId)?.id ?? null}
            onSelect={(item) => handleTodaySelect(item as CarouselTodayItem)}
          />
        }
        stage={stageNode}
        list={
          snapshot ? (
            <CarouselList
              views={snapshot.views}
              bins={snapshot.bins}
              totalRecovered={snapshot.totalRecovered}
              recoveryRatePct={snapshot.recoveryRatePct}
              onSelectItem={(id) => {
                setFocusItemId(id);
                setView('stage');
              }}
            />
          ) : null
        }
      />

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt>
            <Kbd>1</Kbd>–<Kbd>5</Kbd>
          </dt>
          <dd className="text-muted">Switch lens</dd>
          <dt>
            <Kbd>V</Kbd>
          </dt>
          <dd className="text-muted">Switch View as (Grader / Returns lead)</dd>
          <dt>
            <Kbd>L</Kbd>
          </dt>
          <dd className="text-muted">Toggle Carousel / List view</dd>
          <dt>
            <Kbd>Esc</Kbd>
          </dt>
          <dd className="text-muted">Clear selection or close dialog</dd>
          <dt>
            <Kbd>?</Kbd>
          </dt>
          <dd className="text-muted">Show or hide this sheet</dd>
        </dl>
      </Dialog>
    </>
  );
}
