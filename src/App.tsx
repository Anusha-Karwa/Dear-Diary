import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { useMotionOK } from './hooks/useMotion';
import { useSettings } from './hooks/useSettings';
import { setConfettiEnabled } from './lib/confetti';
import { Home } from './pages/Home';
import { BucketPage, CyclePage, JournalPage, PeoplePage } from './pages/Placeholders';
import { SettingsPage } from './pages/SettingsPage';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/bucket" element={<BucketPage />} />
        <Route path="/people" element={<PeoplePage />} />
        <Route path="/cycle" element={<CyclePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Home />} />
      </Routes>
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

  return (
    // reducedMotion "always" turns off transform/layout animations app-wide; "user" follows the OS
    <MotionConfig reducedMotion={animations ? 'user' : 'always'}>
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
