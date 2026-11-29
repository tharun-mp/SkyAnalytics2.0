import { Suspense, lazy } from 'react';
import Sidebar from './components/Sidebar';
import { useRouter } from './router';

const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const AirlinesPage = lazy(() => import('./pages/AirlinesPage'));
const DelaysPage = lazy(() => import('./pages/DelaysPage'));
const AirportsPage = lazy(() => import('./pages/AirportsPage'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const ExplorerPage = lazy(() => import('./pages/ExplorerPage'));
const PredictionPage = lazy(() => import('./pages/PredictionPage'));
const PipelinePage = lazy(() => import('./pages/PipelinePage'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="h-8 w-8 rounded-full border-2 border-navy-600 border-t-accent animate-spin" />
    </div>
  );
}

export default function App() {
  const { route } = useRouter();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-navy-950">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Suspense fallback={<PageLoader />}>
            {route === 'overview' && <OverviewPage />}
            {route === 'airlines' && <AirlinesPage />}
            {route === 'delays' && <DelaysPage />}
            {route === 'airports' && <AirportsPage />}
            {route === 'status' && <StatusPage />}
            {route === 'explorer' && <ExplorerPage />}
            {route === 'prediction' && <PredictionPage />}
            {route === 'pipeline' && <PipelinePage />}
          </Suspense>
        </div>
      </main>
    </div>
  );
}
