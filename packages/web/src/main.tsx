import './styles.css';
import { createGitHistoryWeb } from '@fluxion/git-history/web';
import { createPullRequestsWeb } from '@fluxion/pull-requests/web';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { KIT } from './kit.tsx';

const PRODUCTS = [createPullRequestsWeb(KIT), createGitHistoryWeb(KIT)];

const root = document.getElementById('root');
if (root) createRoot(root).render(<App products={PRODUCTS} />);
