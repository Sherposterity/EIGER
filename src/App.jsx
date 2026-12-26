import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import Hero from './components/Hero';
import SiteNav from './components/SiteNav';
import LaunchBanner from './components/home/LaunchBanner';
import Walkthrough from './components/home/Walkthrough';
import TryIt from './components/home/TryIt';
import WhyEiger from './components/home/WhyEiger';
import MountainRequest from './components/home/MountainRequest';
import Athlete from './components/Athlete';
import VerifiedBy from './components/VerifiedBy';
import GetTheApp from './components/home/GetTheApp';
import EmailCapture from './components/home/EmailCapture';
import Faq from './components/home/Faq';
import Footer from './components/Footer';
import AscentLine from './components/AscentLine';
import { MISSION_REDIRECT, REMOVED_REDIRECTS } from './lib/routes';
import { KICKSTARTER_ON_SITE } from './lib/kickstarterStats';

// Mission and About are split out of the home bundle so the landing page
// ships less JavaScript; they load on first navigation.
const MissionPage = lazy(() => import('./pages/MissionPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const GiveawayPage = lazy(() => import('./pages/GiveawayPage'));
const GiveawayRulesPage = lazy(() => import('./pages/GiveawayRulesPage'));
const VerificationPage = lazy(() => import('./pages/VerificationPage'));
const KickstarterPage = lazy(() => import('./pages/KickstarterPage'));
const RequestPage = lazy(() => import('./pages/RequestPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const DisclosurePage = lazy(() => import('./pages/DisclosurePage'));
// Reviewer portal: hidden (noindex, not linked from nav or footer) except the
// public application form, which the Verification page links to.
const ReviewShell = lazy(() => import('./pages/review/ReviewShell'));
const ReviewBoard = lazy(() => import('./pages/review/ReviewBoard'));
const ReviewMountain = lazy(() => import('./pages/review/ReviewMountain'));
const ReviewAdmin = lazy(() => import('./pages/review/ReviewAdmin'));
const ReviewProducts = lazy(() => import('./pages/review/ReviewProducts'));
const ReviewApply = lazy(() => import('./pages/review/ReviewApply'));

// Client-side navigation keeps the previous scroll position; every route change
// starts at the top unless the URL asks for a section or an in-page anchor.
function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (hash || new URLSearchParams(search).has('section')) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search, hash]);
  return null;
}

// Old home anchors that may still be linked from outside (bios, emails).
const LEGACY_SECTIONS = { platforms: 'get-the-app', waitlist: 'updates' };

function Home() {
  const location = useLocation();

  useEffect(() => {
    // /?section=get-the-app (from other routes) or a plain /#get-the-app link.
    const requested =
      new URLSearchParams(location.search).get('section') ||
      decodeURIComponent(location.hash.replace(/^#/, ''));
    const targetSection = LEGACY_SECTIONS[requested] || requested;

    if (!targetSection) {
      return;
    }

    // The hero video, lazy images and reveal animations keep shifting layout
    // for a moment after mount, so a single scrollIntoView lands short. Scroll
    // once, then re-check a few times and nudge if the target drifted.
    const timers = [];
    let first = true;
    const scrollToSection = () => {
      const node = document.getElementById(targetSection);
      if (!node) return;
      // Sections set scroll-margin-top to clear the fixed nav; measure against it.
      const margin = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
      const offset = node.getBoundingClientRect().top - margin;
      if (first || Math.abs(offset) > 40) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        node.scrollIntoView({ behavior: first && !reduce ? 'smooth' : 'auto', block: 'start' });
      }
      first = false;
    };

    const raf = requestAnimationFrame(scrollToSection);
    [400, 900, 1600, 2600].forEach((ms) => timers.push(setTimeout(scrollToSection, ms)));

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [location.search, location.hash]);

  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <SiteNav />
      <LaunchBanner />
      {/* Signature motif: the Rainier DC route profile as the page's scroll progress. Home only, desktop only. */}
      <AscentLine />
      <main>
        <Hero />
        <Walkthrough />
        <TryIt />
        <WhyEiger />
        <MountainRequest />
        <Athlete />
        <VerifiedBy />
        <GetTheApp />
        <EmailCapture />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}

// Unknown paths get a real not-found page instead of silently showing Home.
// Placeholder copy; the founder will replace it.
function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0A0A0A] px-6 text-center text-white">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="text-white/60">This page does not exist.</p>
      <Link to="/" className="underline underline-offset-4 hover:text-white/60">Go to the home page</Link>
    </div>
  );
}

// Used only when MISSION_REDIRECT is flipped on: keeps the query string.
function MissionRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/about', search }} replace />;
}

function App() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0A0A]" />}>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/mission" element={MISSION_REDIRECT ? <MissionRedirect /> : <MissionPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        {/* Removed pages (the mountain gear pages, 2026-09-30) send old links home. */}
        {Object.entries(REMOVED_REDIRECTS).map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}
        <Route path="/disclosure" element={<DisclosurePage />} />
        <Route path="/verification" element={<VerificationPage />} />
        <Route path="/giveaway" element={<GiveawayPage />} />
        <Route path="/giveaway/rules" element={<GiveawayRulesPage />} />
        {KICKSTARTER_ON_SITE ? <Route path="/kickstarter" element={<KickstarterPage />} /> : null}
        <Route path="/request" element={<RequestPage />} />
        <Route path="/review" element={<ReviewShell />}>
          <Route index element={<ReviewBoard />} />
          <Route path="m/:trailId" element={<ReviewMountain />} />
          <Route path="products" element={<ReviewProducts />} />
          <Route path="admin" element={<ReviewAdmin />} />
          <Route path="apply" element={<ReviewApply />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default App;
