import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  AGED_DAYS,
  DISPOSAL_FEE,
  DONATION_CREDIT,
  GRADE_D_PARTS_FACTOR,
  GRADE_FACTOR,
  HOLDING_RATE_PER_DAY,
  PALLET_HANDLING,
  REFURBISH_PRICE_FACTOR,
  WRITE_OFF_LIMIT,
} from '../domain/config';

export function AboutPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="About Returns Carousel" />

      <Section title="What it does">
        <p className="max-w-2xl text-sm leading-relaxed text-muted">
          Returns Carousel grades post-holiday returns at the bench and ranks every permitted disposition option by net
          dollar recovery — Restock, Refurbish, Liquidate, Donate, Recycle, or Scrap — after enforcing hard food-safety,
          defective-electronics, and battery-recycling rules first.
        </p>
      </Section>

      <Section title="Rules & constants">
        <TableWrap>
          <Table>
            <thead>
              <Tr>
                <Th>Constant</Th>
                <Th numeric>Value</Th>
                <Th>Rule</Th>
              </Tr>
            </thead>
            <tbody>
              <Tr>
                <Td className="font-mono">GRADE_FACTOR</Td>
                <Td numeric>
                  A {GRADE_FACTOR.A} · B {GRADE_FACTOR.B} · C {GRADE_FACTOR.C} · D {GRADE_FACTOR.D}
                </Td>
                <Td>Resale price multiplier by condition grade; Grade D recovers {Math.round(GRADE_D_PARTS_FACTOR * 100)}% parts</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">REFURBISH_PRICE_FACTOR</Td>
                <Td numeric>{REFURBISH_PRICE_FACTOR}</Td>
                <Td>Refurbished resale = originalPrice × {REFURBISH_PRICE_FACTOR} × P(sale) − category refurb cost</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">PALLET_HANDLING</Td>
                <Td numeric>${PALLET_HANDLING.toFixed(2)}</Td>
                <Td>Flat per-unit pallet fee deducted from active buyer bid liquidation recovery</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">DONATION_CREDIT</Td>
                <Td numeric>{Math.round(DONATION_CREDIT * 100)}%</Td>
                <Td>Charitable credit = unitCost × {DONATION_CREDIT} − category handling</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">DISPOSAL_FEE</Td>
                <Td numeric>
                  Recycle ${DISPOSAL_FEE.recycle.toFixed(2)} / Scrap ${DISPOSAL_FEE.scrap.toFixed(2)}
                </Td>
                <Td>Disposal fees for recycle and landfill scrap</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">WRITE_OFF_LIMIT</Td>
                <Td numeric>${WRITE_OFF_LIMIT}</Td>
                <Td>Scrap or recycle above ${WRITE_OFF_LIMIT} unit cost requires approval by a manager other than the grader</Td>
              </Tr>
              <Tr>
                <Td className="font-mono">HOLDING_RATE / AGED_DAYS</Td>
                <Td numeric>
                  {(HOLDING_RATE_PER_DAY * 100).toFixed(1)}%/day · {AGED_DAYS}d
                </Td>
                <Td>Daily holding cost on open returns; flagged aged past {AGED_DAYS} days; seasonal sellDays = 0 after Dec 26</Td>
              </Tr>
            </tbody>
          </Table>
        </TableWrap>
      </Section>

      <Callout tone="info" title="Operational guidance">
        Returns Carousel supports reverse-logistics grading and disposition decisions; it is not food-safety,
        hazardous-waste, tax-deduction, or legal compliance advice. Verify local e-waste and food-handling regulations
        before releasing goods.
      </Callout>
    </div>
  );
}
