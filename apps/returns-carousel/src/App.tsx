import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { BenchPage } from './pages/BenchPage';
import { BidSheetPage } from './pages/BidSheetPage';
import { HomePage } from './pages/HomePage';
import { PalletBuilderPage } from './pages/PalletBuilderPage';
import { RecoveryLedgerPage } from './pages/RecoveryLedgerPage';

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <AppShell immersive>
            <HomePage />
          </AppShell>
        }
      />
      <Route
        path="/bench"
        element={
          <AppShell>
            <BenchPage />
          </AppShell>
        }
      />
      <Route
        path="/pallets"
        element={
          <AppShell>
            <PalletBuilderPage />
          </AppShell>
        }
      />
      <Route
        path="/approvals"
        element={
          <AppShell>
            <ApprovalsPage />
          </AppShell>
        }
      />
      <Route
        path="/bids"
        element={
          <AppShell>
            <BidSheetPage />
          </AppShell>
        }
      />
      <Route
        path="/ledger"
        element={
          <AppShell>
            <RecoveryLedgerPage />
          </AppShell>
        }
      />
      <Route
        path="/about"
        element={
          <AppShell>
            <AboutPage />
          </AppShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
