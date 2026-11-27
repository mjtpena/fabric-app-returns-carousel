import { BookOpen, ClipboardCheck, Disc, Gavel, Info, Layers, ShieldCheck } from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons = [
  <Disc className="h-4 w-4" />,
  <ClipboardCheck className="h-4 w-4" />,
  <Layers className="h-4 w-4" />,
  <ShieldCheck className="h-4 w-4" />,
  <Gavel className="h-4 w-4" />,
  <BookOpen className="h-4 w-4" />,
  <Info className="h-4 w-4" />,
];

const nav = config.nav.map((item, i) => ({ ...item, icon: icons[i] }));

mountApp({ ...config, nav }, <App />);
