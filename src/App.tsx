import { AnimatePresence, MotionConfig } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { useMotionOK } from './hooks/useMotion';
import { useSettings } from './hooks/useSettings';
import { setConfettiEnabled } from './lib/confetti';
import { startReminderLoop } from './lib/notify';
import { startGoogleSync } from './lib/google';
import { startCloudSync } from './lib/cloud';
import { PageHeader } from './components/PageHeader';
import { PageTransition } from './components/PageTransition';
import { Home } from './pages/Home';
import { StickerDefs } from './components/stickers/StickerImage';

/* Pages load on demand, so the first screen (Home) downloads less */
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));
const TodayPage = named(() => import('./pages/Today'), 'Today');
const ListsPage = named(() => import('./pages/Lists'), 'ListsPage');
const JournalPage = named(() => import('./pages/journal/JournalPage'), 'JournalPage');
const JournalEditor = named(() => import('./pages/journal/JournalEditor'), 'JournalEditor');
const BucketPage = named(() => import('./pages/bucket/BucketPage'), 'BucketPage');
const MoodboardPage = named(() => import('./pages/bucket/Moodboard'), 'MoodboardPage');
const PeoplePage = named(() => import('./pages/people/PeoplePage'), 'PeoplePage');
const CyclePage = named(() => import('./pages/cycle/CyclePage'), 'CyclePage');
const SettingsPage = named(() => import('./pages/SettingsPage'), 'SettingsPage');
const DesignKit = named(() => import('./pages/DesignKit'), 'DesignKit');

function PageLoading() {
  return <p className="py-20 text-center font-hand text-3xl text-ink-soft">turning the page… ✿</p>;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Suspense fallback={<PageLoading />} key={location.pathname}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route path="/today" element={<TodayPage />} />
        <Route path="/lists" element={<ListsPage />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/journal/:id" element={<JournalEditor />} />
        <Route path="/bucket" element={<BucketPage />} />
        <Route path="/bucket/:id" element={<MoodboardPage />} />
        <Route path="/people" element={<PeoplePage />} />
        <Route path="/cycle" element={<CyclePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/design-kit" element={<PageTransition><PageHeader title="Design kit" subtitle="all the little pieces ✿" /><DesignKit /></PageTransition>} />
        <Route path="*" element={<Home />} />
      </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

export default function App() {
  const { animations } = useSettings();
  const motionOK = useMotionOK();

  // Keep non-React animation (confetti, CSS transitions) in step with the setting
  useEffect(() => {
    setConfettiEnabled(motionOK);
    document.documentElement.classList.toggle('no-motion', !animations);
  }, [motionOK, animations]);

  // fire reminder notifications while the app is open
  useEffect(() => startReminderLoop(), []);
  // Google Calendar: push local changes, watch online/offline
  useEffect(() => startGoogleSync(), []);
  // Neon cloud sync: shares data and photos between your devices
  useEffect(() => startCloudSync(), []);

  return (
    // reducedMotion "always" turns off transform/layout animations app-wide; "user" follows the OS
    <MotionConfig reducedMotion={animations ? 'user' : 'always'}>
      <StickerDefs />
      <ToastProvider>
        <BrowserRouter>
          <Layout>
            <AnimatedRoutes />
          </Layout>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}
