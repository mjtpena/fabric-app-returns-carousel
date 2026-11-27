import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Returns Carousel: grading post-holiday returns by net recovery',
  persona: 'demo-admin',
  scenes: [
    {
      id: 'hook',
      say: [
        'After Christmas the returns mountain arrives, and binning sealed seasonal stock throws away real recovery.',
        'Returns Carousel puts every ungraded parcel on a rotating brass-and-oak sorting turntable.',
      ],
      async run(h) {
        await h.goto('/', 'demo-admin');
        await h.pause(1400);
      },
    },
    {
      id: 'lenses',
      say: [
        'Switch to the Age lens to spot parcels past fourteen days with scuffed corners and accruing holding cost.',
        'Switch to Net recovery to see which returns still earn margin versus negative disposal fees.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Age' }));
        await h.pause(1100);
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Net recovery' }));
        await h.pause(1100);
      },
    },
    {
      id: 'today-focus',
      say: [
        'Clicking an aged parcel in Today focuses it on the belt and opens the quick-grade inspector.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('button', { name: /aged parcels past 14 days/i }));
        await h.pause(1200);
      },
    },
    {
      id: 'view-as',
      say: [
        'Switching View as between Grader and Returns lead keeps bench grading separate from manager approvals.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: 'Returns lead' }));
        await h.pause(900);
        await h.click(h.page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: 'Grader' }));
        await h.pause(900);
      },
    },
    {
      id: 'bench-rules',
      say: [
        'At the Grading bench, hard safety rules run first so opened food hampers can never be restocked or donated.',
        'Every surviving option shows its exact net-recovery arithmetic before the diverter arm sweeps the parcel.',
      ],
      async run(h) {
        await h.goto('/bench', 'demo-admin');
        await h.pause(1300);
      },
    },
    {
      id: 'approvals-ledger',
      say: [
        'Write-offs over one hundred fifty dollars require a manager other than the grader to sign off.',
        'The Recovery ledger reconciles every chute bin total with an append-only audit trail on Microsoft Fabric Apps.',
      ],
      async run(h) {
        await h.goto('/approvals', 'demo-admin');
        await h.pause(1000);
        await h.goto('/ledger', 'demo-admin');
        await h.pause(1300);
      },
    },
  ],
};
