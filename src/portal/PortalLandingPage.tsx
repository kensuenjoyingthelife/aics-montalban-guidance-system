import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  MessageSquareLock,
  Laptop,
  Smartphone,
  Download,
  ArrowRight,
  ChevronDown,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Clock,
  EyeOff,
  Menu,
  X,
  ArrowUp,
  Send,
  Bell,
  Sparkles,
  Users,
  HeartHandshake,
  ShieldAlert,
  Flame,
  Building2,
  ClipboardCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { PrivacyTerms, type LegalTab } from '../components/legal/PrivacyTerms';

interface PortalLandingPageProps {
  onOpenPortal: () => void;
}

const EASE_APPLE: [number, number, number, number] = [0.23, 1, 0.32, 1];

/** GPU-only bi-directional scroll reveal (animates smoothly on BOTH scroll down and scroll up) */
const ScrollReveal: React.FC<{
  children: React.ReactNode;
  delay?: number;
  direction?: 'up' | 'left' | 'right' | 'zoom';
  className?: string;
}> = ({ children, delay = 0, direction = 'up', className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hiddenTransform =
    direction === 'left'
      ? 'translate3d(-64px, 0, 0) scale(0.95)'
      : direction === 'right'
        ? 'translate3d(64px, 0, 0) scale(0.95)'
        : direction === 'zoom'
          ? 'translate3d(0, 28px, 0) scale(0.9)'
          : 'translate3d(0, 56px, 0) scale(0.95)';

  return (
    <div
      ref={ref}
      style={{
        transitionProperty: 'opacity, transform',
        transitionDuration: visible ? '880ms' : '320ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        transitionDelay: visible ? `${delay}ms` : '0ms',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0) scale(1)' : hiddenTransform,
        willChange: 'opacity, transform',
      }}
      className={className}
    >
      {children}
    </div>
  );
};

export const PortalLandingPage: React.FC<PortalLandingPageProps> = ({ onOpenPortal }) => {
  const { locale, setLocale } = useLanguage();
  const { theme, setThemeMode, toggleThemeWithAura } = useTheme();
  const isTl = locale === 'tl';
  const isDark = theme === 'dark';

  // Promotional landing page always opens in Light Mode by default
  useLayoutEffect(() => {
    setThemeMode('light');
  }, [setThemeMode]);

  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [heroScrollY, setHeroScrollY] = useState(0);
  const [activeSection, setActiveSection] = useState<string>('');
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Interactive "What You Can Report" selected card (none pre-selected on load)
  const [selectedConcern, setSelectedConcern] = useState<number | null>(null);

  // Interactive Device Access switcher + active step
  const [deviceTab, setDeviceTab] = useState<'desktop' | 'android' | 'ios'>(() => {
    if (typeof window !== 'undefined') {
      if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return 'ios';
      if (window.innerWidth < 1024) return 'android';
    }
    return 'desktop';
  });
  const [activeAccessStep, setActiveAccessStep] = useState<number>(0);

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      setShowTopBtn(y > 420);
      setHeroScrollY(Math.min(y, 680));
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0);

      const ids = ['reportable', 'access', 'guidelines', 'faq'];
      let current = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) {
          current = `#${id}`;
        }
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { href: '#reportable', label: 'What to Report' },
    { href: '#access', label: 'How to Access' },
    { href: '#guidelines', label: 'Guidelines' },
    { href: '#faq', label: 'FAQ' },
  ];

  const handleSmoothNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    if (href === '#hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.querySelector(href);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const ICON_TONE =
    'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#2997FF]/15 dark:text-[#2997FF] transition-all duration-200 group-hover:bg-[#0071E3] group-hover:text-white group-hover:scale-105 group-hover:shadow-[0_8px_20px_-6px_rgba(0,113,227,0.55)]';
  const INTERACTIVE_CARD =
    'group transition-all duration-200 hover:-translate-y-1.5 hover:border-[#0071E3]/45 dark:hover:border-[#2997FF]/50 hover:bg-white dark:hover:bg-[#142038] hover:shadow-[0_20px_44px_-18px_rgba(0,113,227,0.22)]';

  const guidelines = [
    {
      icon: CheckCircle2,
      title: '1. Be Honest and Clear',
      body: isTl
        ? 'Isulat nang totoo ang nangyari, kailan, at saan. Mas madali kang matutulungan ng Guidance kapag malinaw ang kwento mo.'
        : 'Tell the truth about what happened, when, and where. Clear details help Guidance assist you faster.',
    },
    {
      icon: EyeOff,
      title: '2. Confidential, Not Anonymous',
      body: isTl
        ? 'Kailangan ang student account para walang prank report, pero protektado ka ng RA 10173. Hinding-hindi sasabihin sa inireklamo kung sino ka.'
        : 'A student account prevents fake reports, while RA 10173 protects your identity. The reported student is never told who you are.',
    },
    {
      icon: AlertTriangle,
      title: '3. Not for Immediate Emergencies',
      body: isTl
        ? 'Kung may nasasaktan o nasa panganib ngayon mismo, pumunta agad sa Guidance Office, pinakamalapit na teacher, o guard.'
        : 'If someone is in physical danger right now, go immediately to the Guidance Office, nearest teacher, or campus guard.',
    },
    {
      icon: UserCheck,
      title: '4. Keep Your Account Private',
      body: isTl
        ? 'Huwag ipahiram ang account o password mo sa iba. Laging mag-sign out o gumamit ng Quick Exit kapag nakigamit ng computer.'
        : 'Never share your password or borrow another student’s account. Always sign out or use Quick Exit on shared computers.',
    },
  ];

  const faqs = [
    {
      q: isTl ? 'Malalaman ba ng inireklamo ko kung sino ako?' : 'Will the person I reported know who I am?',
      a: isTl
        ? 'Hindi. Ang Guidance Office lang ang nakakabasa ng ulat mo. Hindi kailanman ibinibigay ang pangalan mo sa inireklamo o sa ibang estudyante (protektado ng RA 10173).'
        : 'No. Only the Guidance Office can read your report. Your name is never shared with the reported student or classmates (protected by RA 10173).',
    },
    {
      q: isTl ? 'Kailangan ko bang mag-install kung computer o laptop ang gamit ko?' : 'Do I need to install anything on a computer or laptop?',
      a: isTl
        ? 'Hindi na. I-click mo lang ang "Open AICS Portal" sa page na ito at diretso ka na sa Sign In o Create Account.'
        : 'No. Just click "Open AICS Portal" on this page and you can sign in or create your account right away in your browser.',
    },
    {
      q: isTl ? 'Paano i-install ang AICS Mobile App sa Android?' : 'How do I install the AICS Mobile App on Android?',
      a: isTl
        ? 'Pindutin ang "Download Android App (.APK)". Kapag tapos na ang download, buksan ang file at pindutin ang Install. Kung magtanong ang phone tungkol sa "Install unknown apps", i-allow lang ang Chrome.'
        : 'Tap "Download Android App (.APK)". Once downloaded, open the file and tap Install. If your phone asks about "Install unknown apps", simply allow your browser.',
    },
    {
      q: isTl ? 'Paano gumawa ng student account?' : 'How do I create my student account?',
      a: isTl
        ? 'Pindutin ang Create Account, ilagay ang iyong opisyal na impormasyon bilang estudyante ng AICS Montalban, personal Gmail, at sariling password.'
        : 'Tap Create Account, enter your official AICS Montalban student information, personal Gmail, and create your own password.',
    },
    {
      q: isTl ? 'Kailan ako makakapag-chat sa Guidance Office?' : 'When can I chat with the Guidance Office?',
      a: isTl
        ? 'Kapag naipadala mo na ang ulat at tinanggap (Accepted) ito ng Guidance Office, awtomatikong magbubukas ang pribadong chat sa loob ng portal.'
        : 'Once you send a report and the Guidance Office accepts it, your private 1-on-1 chat opens automatically inside the portal.',
    },
    {
      q: isTl ? 'Paano kung nakalimutan ko ang password ko?' : 'What if I forget my password?',
      a: isTl
        ? 'Pindutin ang "Forgot Password" sa Sign In screen para mag-reset gamit ang Gmail mo, o pumunta nang direkta sa AICS Montalban Guidance Office.'
        : 'Tap "Forgot Password" on the Sign In screen to reset via your Gmail, or visit the AICS Montalban Guidance Office directly.',
    },
  ];

  return (
    <div className="relative isolate min-h-screen w-full bg-transparent text-[#172B45] dark:text-[#F5F5F7] font-[-apple-system,BlinkMacSystemFont,'SF_Pro_Display','SF_Pro_Text','Inter',sans-serif] antialiased selection:bg-[#38BDF8]/30 selection:text-white transition-colors duration-200">
      <div
        aria-hidden
        className={`aics-aurora fixed inset-0 -z-10 pointer-events-none overflow-hidden ${isTabHidden ? 'is-paused' : ''}`}
      >
        <div className="aics-aurora-blob aics-aurora-blob-a" />
        <div className="aics-aurora-blob aics-aurora-blob-b" />
        <div className="aics-aurora-blob aics-aurora-blob-c" />
      </div>
      {/* =====================================================================
          SEAMLESS FULL-WIDTH HEADER (TRANSPARENT OVER HERO -> FROSTED ON SCROLL)
      ===================================================================== */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-200 ${
          scrolled
            ? 'bg-white dark:bg-[#0B1220] border-b border-black/[0.08] dark:border-white/[0.1] shadow-[0_6px_24px_-10px_rgba(0,0,0,0.1)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 h-[82px] flex items-center justify-between gap-4">
          <a href="#hero" onClick={(e) => handleSmoothNav(e, '#hero')} className="flex items-center gap-3 min-w-0 group">
            <img
              src="/aics-logo.jpg"
              alt="AICS Montalban"
              className={`w-12 h-12 rounded-full object-cover shrink-0 transition-all ${
                scrolled ? 'ring-1 ring-black/10 dark:ring-white/20' : 'ring-2 ring-white/30'
              }`}
            />
            <div className="min-w-0 leading-tight">
              <p
                className={`text-[20px] font-bold tracking-tight truncate transition-colors ${
                  scrolled ? 'text-[#1D1D1F] dark:text-white' : 'text-white'
                }`}
              >
                AICS MONTALBAN BRANCH
              </p>
              <p
                className={`text-[12px] font-medium truncate transition-colors ${
                  scrolled ? 'text-[#6E6E73] dark:text-[#98989D]' : 'text-sky-200/90'
                }`}
              >
                AICS Report Concern
              </p>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
            {navItems.map((item) => {
              const isActive = activeSection === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleSmoothNav(e, item.href)}
                  className={`text-[20px] font-semibold transition-colors duration-150 whitespace-nowrap ${
                    scrolled
                      ? isActive
                        ? 'text-[#0071E3] dark:text-[#2997FF] underline underline-offset-8 decoration-2'
                        : 'text-[#424245] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                      : isActive
                        ? 'text-sky-300 underline underline-offset-8 decoration-2'
                        : 'text-white/90 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            {/* Segmented EN / TL Switcher */}
            <div
              className={`hidden sm:flex items-center p-0.5 rounded-full border transition-colors ${
                scrolled
                  ? 'bg-black/[0.05] dark:bg-white/[0.08] border-black/[0.06] dark:border-white/[0.08]'
                  : 'bg-white/12 backdrop-blur-md border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-3 py-1 rounded-full text-[20px] font-bold transition-all duration-150 cursor-pointer ${
                  !isTl
                    ? scrolled
                      ? 'bg-white dark:bg-[#1E293B] text-[#1D1D1F] dark:text-white shadow-xs'
                      : 'bg-white text-[#061C4D] shadow-xs'
                    : scrolled
                      ? 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                      : 'text-white/80 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLocale('tl')}
                className={`px-3 py-1 rounded-full text-[20px] font-bold transition-all duration-150 cursor-pointer ${
                  isTl
                    ? scrolled
                      ? 'bg-white dark:bg-[#1E293B] text-[#1D1D1F] dark:text-white shadow-xs'
                      : 'bg-white text-[#061C4D] shadow-xs'
                    : scrolled
                      ? 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                      : 'text-white/80 hover:text-white'
                }`}
              >
                TL
              </button>
            </div>

            <button
              type="button"
              onClick={toggleThemeWithAura}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                scrolled
                  ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                  : 'bg-white/12 backdrop-blur-md border border-white/20 text-white hover:bg-white/22'
              }`}
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={onOpenPortal}
              className={`hidden lg:inline-flex items-center gap-2 h-12 px-6 rounded-full text-[20px] font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                scrolled
                  ? 'bg-[#0071E3] hover:bg-[#0077ED] text-white shadow-sm'
                  : 'bg-white/18 hover:bg-white/28 backdrop-blur-xl text-white border border-white/30'
              }`}
            >
              <span>Open AICS Report Concern</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className={`md:hidden w-9 h-9 rounded-full flex items-center justify-center active:scale-[0.97] transition-all cursor-pointer ${
                scrolled
                  ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white'
                  : 'bg-white/12 backdrop-blur-md border border-white/20 text-white'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 2px Scroll Progress Hairline */}
        <div className="w-full h-[2px] bg-transparent overflow-hidden">
          <div
            className="h-full bg-[#007AFF] dark:bg-[#0A84FF] origin-left transition-transform duration-75"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: EASE_APPLE }}
              className="pointer-events-auto md:hidden mx-3 mt-2 rounded-[24px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#111827] px-5 py-4 space-y-3 shadow-2xl"
            >
              <div className="flex flex-col space-y-1">
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleSmoothNav(e, item.href)}
                    className="py-2.5 text-[15px] font-semibold text-[#1D1D1F] dark:text-white"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
              <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center p-0.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1]">
                  <button
                    type="button"
                    onClick={() => setLocale('en')}
                    className={`px-3 py-1 rounded-full text-xs font-bold ${!isTl ? 'bg-white text-[#1D1D1F]' : 'text-[#6E6E73] dark:text-[#A1A1A6]'}`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocale('tl')}
                    className={`px-3 py-1 rounded-full text-xs font-bold ${isTl ? 'bg-white text-[#1D1D1F]' : 'text-[#6E6E73] dark:text-[#A1A1A6]'}`}
                  >
                    TL
                  </button>
                </div>
                <a
                  href="/aics-kalang-ba.apk"
                  download="AICS_Report_Concern.apk"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold active:scale-[0.97]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download App (.APK)</span>
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* ===================================================================
            BAND 1: FULL-BLEED AICS MONTALBAN CAMPUS HERO + INTERACTIVE SIMULATOR
        =================================================================== */}
        <section
          id="hero"
          className="relative overflow-x-clip flex flex-col"
        >
          {/* Full-Bleed Edge-to-Edge Campus Hero Banner (Auto-fits 100% of any monitor) */}
          <div className="relative w-full min-h-screen min-h-[100dvh] pt-24 pb-12 sm:pt-28 sm:pb-16 flex items-center overflow-hidden">
            {/* Subtle Scroll-Linked Parallax on Campus Artwork (GPU-only transform) */}
            <motion.img
              src="/aics-montalban-hero.jpg"
              alt="AICS Montalban Campus"
              initial={{ scale: 1.08, opacity: 0.9 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: EASE_APPLE }}
              style={{
                transform: `translate3d(0, ${heroScrollY * 0.22}px, 0) scale(${1 + heroScrollY * 0.00018})`,
              }}
              className="absolute inset-0 w-full h-full object-cover object-right sm:object-center will-change-transform brightness-[1.04] contrast-[1.06] saturate-[0.85]"
            />
            {/* Clean Left-to-Right AICS Royal Blue Gradient — Text Readable on Left, Campus Bright & Clear on Right */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(96deg, rgba(6, 24, 66, 0.94) 0%, rgba(10, 41, 107, 0.80) 42%, rgba(13, 55, 140, 0.22) 100%)',
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6, 24, 66, 0.45) 0%, rgba(6, 24, 66, 0) 28%, rgba(6, 24, 66, 0.42) 100%)',
              }}
            />

            {/* Left-Aligned Kinetic Hero Content */}
            <div className="relative z-10 w-full max-w-[1680px] w-full mx-auto px-5 sm:px-8">
              <div className="max-w-2xl text-left">
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.28, delay: 0.05, ease: EASE_APPLE }}
                  className="inline-flex items-center gap-2.5 mb-5"
                >
                  <span className="h-[2px] w-7 rounded-full bg-sky-400" aria-hidden="true" />
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-sky-300">
                    AICS Montalban · Guidance Office
                  </span>
                </motion.div>

                <h1 className="text-[40px] sm:text-[58px] lg:text-[68px] font-bold tracking-[-0.035em] leading-[1.03] text-white">
                  <motion.span
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, delay: 0.12, ease: EASE_APPLE }}
                    className="block"
                  >
                    AICS Report Concern.
                  </motion.span>
                  <motion.span
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, delay: 0.19, ease: EASE_APPLE }}
                    className="block text-sky-300"
                  >
                    Report campus issues privately.
                  </motion.span>
                </h1>

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.26, ease: EASE_APPLE }}
                  className="mt-5 text-[16px] sm:text-[18.5px] leading-relaxed text-sky-50/90 max-w-xl font-normal"
                >
                  {isTl
                    ? 'Mag-report ng bullying, vaping, away, o anumang problema sa campus nang direkta at pribado sa AICS Montalban Guidance Office.'
                    : 'Report bullying, vaping, fights, or any campus concern directly to the AICS Montalban Guidance Office — safely and confidentially.'}
                </motion.p>

                {/* Two Distinct Interactive Pill CTAs */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.32, ease: EASE_APPLE }}
                  className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5"
                >
                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="group hidden lg:inline-flex items-center justify-center gap-2.5 h-12 pl-7 pr-6 rounded-full bg-gradient-to-b from-[#1E90FF] to-[#0066D6] hover:from-[#339CFF] hover:to-[#0071E3] text-white text-[15px] font-semibold shadow-[0_14px_32px_-8px_rgba(0,113,227,0.65),inset_0_1px_0_rgba(255,255,255,0.35)] transition-[transform,box-shadow,background] duration-150 active:scale-[0.97] cursor-pointer"
                  >
                    <span>Open AICS Report Concern</span>
                    <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center transition-transform duration-150 group-hover:translate-x-1">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <a
                    href="/aics-kalang-ba.apk"
                    download="AICS_Report_Concern.apk"
                    className="group lg:hidden inline-flex items-center justify-center gap-2.5 h-12 pl-7 pr-6 rounded-full bg-gradient-to-b from-[#1E90FF] to-[#0066D6] hover:from-[#339CFF] hover:to-[#0071E3] text-white text-[15px] font-semibold shadow-[0_14px_32px_-8px_rgba(0,113,227,0.65),inset_0_1px_0_rgba(255,255,255,0.35)] transition-[transform,box-shadow,background] duration-150 active:scale-[0.97]"
                  >
                    <Download className="w-4 h-4 transition-transform duration-150 group-hover:translate-y-0.5" />
                    <span>Download Android App (.APK)</span>
                  </a>

                  <a
                    href="#access"
                    onClick={(e) => handleSmoothNav(e, '#access')}
                    className="group lg:hidden inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white/12 backdrop-blur-2xl hover:bg-white/22 text-white border border-white/30 text-[14px] font-semibold transition-all duration-150 active:scale-[0.97]"
                  >
                    <span>{isTl ? 'Paano I-install (Android / iOS)' : 'Installation Guide'}</span>
                    <ChevronDown className="w-4 h-4 opacity-80 transition-transform duration-150 group-hover:translate-y-0.5" />
                  </a>

                  <a
                    href="#reportable"
                    onClick={(e) => handleSmoothNav(e, '#reportable')}
                    className="group hidden lg:inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white/12 backdrop-blur-2xl hover:bg-white/22 text-white border border-white/30 text-[15px] font-semibold transition-all duration-150 active:scale-[0.97]"
                  >
                    <span>What You Can Report</span>
                    <ChevronDown className="w-4 h-4 opacity-80 transition-transform duration-150 group-hover:translate-y-0.5" />
                  </a>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            BAND 2A: WHAT YOU CAN REPORT (FULL SCREEN SECTION)
        =================================================================== */}
        <section id="reportable" className="min-h-[calc(100dvh-82px)] scroll-mt-[82px] flex flex-col justify-center py-20 px-5 sm:px-8 bg-transparent dark:bg-[#080E1C] border-t border-white/15 dark:border-white/[0.06]">
          <div className="max-w-[1680px] w-full mx-auto">
            <ScrollReveal direction="zoom" className="text-center max-w-4xl mx-auto mb-12">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#A5E8FF] dark:text-[#2997FF]">
                What You Can Report
              </p>
              <h2 className="mt-2 text-[30px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
                Speak up about any campus concern.
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-[#E1EDF8] dark:text-[#A1A1A6] max-w-2xl mx-auto">
                {isTl
                  ? 'Hindi mo kailangang mag-alala kung pwede bang i-report ang nararanasan mo. Narito ang mga karaniwang concern na tinutulungan ng AICS Guidance Office.'
                  : 'Not sure if your situation can be reported? Here are the campus concerns the AICS Guidance Office handles confidentially.'}
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  icon: ShieldAlert,
                  tag: isTl ? 'Proteksyon' : 'Child Protection',
                  title: 'Bullying & Cyberbullying',
                  desc: isTl
                    ? 'Paulit-ulit na panunukso, pagbubukod, pananakot, o online harassment na nakakaapekto sa iyong kaligtasan.'
                    : 'Repeated teasing, social exclusion, intimidation, or online harassment affecting a student’s safety and well-being.',
                },
                {
                  icon: AlertTriangle,
                  tag: isTl ? 'Kaligtasan' : 'Campus Safety',
                  title: 'Physical Harm, Threats & Safety',
                  desc: isTl
                    ? 'Pananakit, pagbabanta, panghahamon ng away, o anumang delikadong asal sa loob o labas ng paaralan.'
                    : 'Physical altercations, threats, intimidation, or any unsafe behavior inside or outside school premises.',
                },
                {
                  icon: Flame,
                  tag: isTl ? 'Polisiya' : 'Substance Policy',
                  title: 'Prohibited Items & Substance Concerns',
                  desc: isTl
                    ? 'Pagdadala o paggamit ng vape, sigarilyo, alak, matutulis na bagay, o iba pang bawal na gamit sa campus.'
                    : 'Possession or use of vapes, cigarettes, alcohol, sharp objects, or other banned items on campus.',
                },
                {
                  icon: Building2,
                  tag: isTl ? 'Asal sa Klase' : 'School Policy',
                  title: 'School Policy & Behavioral Concerns',
                  desc: isTl
                    ? 'Panggugulo sa klase, madalas na cutting classes, kawalan ng respeto, o pagsira ng gamit ng paaralan.'
                    : 'Class disruption, habitual truancy, disrespect toward staff or peers, or damage to school property.',
                },
                {
                  icon: Users,
                  tag: isTl ? 'Para sa Kaklase' : 'Peer Referral',
                  title: 'Peer Referral (Report for a Classmate)',
                  desc: isTl
                    ? 'May kaklase ka bang dumaranas ng problema o natatakot magsalita? Magpadala ng kumpidensyal na referral para sa kanya.'
                    : 'Concerned about a classmate who is experiencing distress or afraid to speak up? Submit a confidential referral for them.',
                },
                {
                  icon: ShieldCheck,
                  tag: isTl ? 'Student Handbook' : 'Student Handbook',
                  title: 'Theft, Extortion & Lost Property',
                  desc: isTl
                    ? 'Pagnanakaw, pangongotong (panghihingi ng pera o gamit nang sapilitan), o nawawalang personal na gamit sa campus.'
                    : 'Stealing, extortion (forcing someone to give money or items), or missing personal belongings inside campus.',
                },
              ].map((cat, idx) => {
                const Icon = cat.icon;
                const isSelected = selectedConcern === idx;
                return (
                  <ScrollReveal key={cat.title} delay={idx * 95} direction={idx % 3 === 0 ? 'left' : idx % 3 === 2 ? 'right' : 'up'}>
                    <button
                      type="button"
                      onClick={() => setSelectedConcern(idx)}
                      onMouseMove={(e) => {
                        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const y = e.clientY - rect.top;
                        const rx = ((y / rect.height) - 0.5) * -6;
                        const ry = ((x / rect.width) - 0.5) * 6;
                        e.currentTarget.style.setProperty('--mx', `${x}px`);
                        e.currentTarget.style.setProperty('--my', `${y}px`);
                        e.currentTarget.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = '';
                      }}
                      className={`group relative overflow-hidden w-full text-left h-full rounded-[24px] backdrop-blur-md p-7 cursor-pointer active:scale-[0.98] transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                        isSelected
                          ? 'bg-white/95 dark:bg-[#0A1D42]/90 border-2 border-[#0284C7] dark:border-[#38BDF8] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_20px_44px_-14px_rgba(2,132,199,0.45)]'
                          : 'bg-white/95 dark:bg-[#071633]/85 border border-white/70 dark:border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_32px_-12px_rgba(2,11,31,0.28)] hover:border-sky-300/80 dark:hover:border-sky-400/40'
                      }`}
                    >
                      {/* Mouse-tracking radial spotlight */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                        style={{
                          background: 'radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), rgba(56, 189, 248, 0.16), transparent 70%)',
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-between mb-5">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 ${
                            isSelected
                              ? 'bg-gradient-to-br from-[#0284C7] to-[#1D4ED8] text-white shadow-[0_8px_20px_-6px_rgba(2,132,199,0.6),inset_0_1px_0_rgba(255,255,255,0.35)]'
                              : 'bg-sky-500/12 dark:bg-sky-400/15 text-[#0B1E48] dark:text-sky-300 border border-sky-500/20 dark:border-sky-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
                          }`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#0B1E48]/[0.06] dark:bg-white/[0.08] text-[#0B1E48]/75 dark:text-sky-200/80 text-[11px] font-bold tracking-wide">
                          {cat.tag}
                        </span>
                      </div>
                      <h3 className={`relative z-10 text-[20px] sm:text-[21px] font-bold tracking-tight transition-colors duration-200 ${isSelected ? 'text-[#0284C7] dark:text-[#38BDF8]' : 'text-[#0B1E48] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8]'}`}>
                        {cat.title}
                      </h3>
                      <p className="relative z-10 mt-2.5 text-[15.5px] leading-relaxed text-[#424245] dark:text-[#CBD5E1]">
                        {cat.desc}
                      </p>
                    </button>
                  </ScrollReveal>
                );
              })}
            </div>

            {/* Interactive Action Strip for Selected Concern */}
            <ScrollReveal delay={100} className="mt-8">
              <div className="rounded-[22px] bg-white dark:bg-[#111827] border border-black/[0.08] dark:border-white/[0.1] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                <p className="text-[14px] text-[#424245] dark:text-[#D1D1D6]">
                  {isTl
                    ? 'May nararanasan ka bang ganito? Pribado itong matatanggap ng AICS Guidance Office.'
                    : 'Experiencing this? The AICS Guidance Office will receive your report confidentially.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold shrink-0 active:scale-[0.97] transition-all cursor-pointer"
                >
                  <span>Report This Concern</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ===================================================================
            BAND 3 (PURE WHITE): CHOOSE YOUR DEVICE
        =================================================================== */}
        <section id="access" className="min-h-[calc(100dvh-82px)] scroll-mt-[82px] flex flex-col justify-center py-20 px-5 sm:px-8 bg-transparent dark:bg-[#050914] border-t border-white/15 dark:border-white/[0.06]">
          <div className="max-w-[1680px] w-full mx-auto">
            <ScrollReveal direction="zoom" className="text-center max-w-4xl mx-auto mb-12">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#A5E8FF] dark:text-[#2997FF]">
                Choose Your Device
              </p>
              <h2 className="mt-2 text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
                Simple on your computer, Android, or iPhone.
              </h2>

              <div className="mt-7 grid grid-cols-3 sm:inline-flex p-1.5 rounded-2xl sm:rounded-full bg-white dark:bg-[#111827] border border-black/[0.08] dark:border-white/[0.1] shadow-sm w-full sm:w-auto max-w-md sm:max-w-none mx-auto">
                {(
                  [
                    ['desktop', Laptop, 'Desktop'],
                    ['android', Smartphone, 'Android (.APK)'],
                    ['ios', Smartphone, 'iOS (Safari)'],
                  ] as const
                ).map(([id, Icon, label]) => {
                  const active = deviceTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDeviceTab(id)}
                      className={`relative inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-2.5 rounded-xl sm:rounded-full text-[12px] sm:text-[14px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        active ? 'text-white' : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="deviceTabPill"
                          transition={{ duration: 0.22, ease: EASE_APPLE }}
                          className="absolute inset-0 rounded-xl sm:rounded-full bg-[#0071E3]"
                        />
                      )}
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10 shrink-0" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            </ScrollReveal>

            <ScrollReveal delay={120} direction="zoom">
              <AnimatePresence mode="wait">
                {deviceTab === 'desktop' ? (
                  <motion.div
                    key="desktop"
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.98 }}
                    transition={{ duration: 0.22, ease: EASE_APPLE }}
                    className="rounded-[28px] bg-white dark:bg-[#111827] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_18px_48px_-20px_rgba(0,0,0,0.08)] p-7 sm:p-10"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
                      <div className="lg:col-span-3 space-y-6">
                        <div>
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${ICON_TONE}`}>
                            <Laptop className="w-3.5 h-3.5" />
                            No install needed
                          </span>
                          <h3 className="mt-3 text-[24px] sm:text-[28px] font-bold tracking-tight text-[#1D1D1F] dark:text-white">
                            Open the link right in your browser.
                          </h3>
                        </div>

                        <ol className="space-y-3">
                          {[
                            isTl
                              ? 'I-click ang "Open AICS Report Concern" para pumunta agad sa Sign In screen.'
                              : 'Click "Open AICS Report Concern" to open the Sign In screen.',
                            isTl
                              ? 'Mag-Sign In o gumawa ng account gamit ang iyong opisyal na impormasyon bilang estudyante.'
                              : 'Sign in or create your account using your official student information.',
                            isTl
                              ? 'Mag-explore, ipadala ang concern mo, at subaybayan ang tugon ng Guidance.'
                              : 'Explore your dashboard, submit your concern, and track Guidance updates.',
                          ].map((step, i) => (
                            <li key={i}>
                              <button
                                type="button"
                                onClick={() => setActiveAccessStep(i)}
                                className={`w-full text-left flex items-start gap-3.5 p-3 rounded-2xl border transition-all duration-150 cursor-pointer active:scale-[0.99] ${
                                  activeAccessStep === i
                                    ? 'bg-[#0071E3]/[0.06] dark:bg-[#2997FF]/10 border-[#0071E3]/35 dark:border-[#2997FF]/40'
                                    : 'border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                                }`}
                              >
                                <span
                                  className={`w-7 h-7 rounded-full text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                    activeAccessStep === i
                                      ? 'bg-[#0071E3] text-white'
                                      : 'bg-black/[0.08] dark:bg-white/[0.12] text-[#1D1D1F] dark:text-white'
                                  }`}
                                >
                                  {i + 1}
                                </span>
                                <p className="text-[15px] leading-relaxed text-[#1D1D1F] dark:text-[#E5E5EA] font-medium">
                                  {step}
                                </p>
                              </button>
                            </li>
                          ))}
                        </ol>

                        <button
                          type="button"
                          onClick={onOpenPortal}
                          className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[15px] font-semibold shadow-md transition-all duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          <span>Open AICS Report Concern</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="lg:col-span-2 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4">
                        {/* Chrome / Edge Address Bar PWA Install Visual */}
                        <div className="rounded-xl bg-white dark:bg-[#0B1325] border border-black/[0.08] dark:border-white/[0.1] p-3.5 space-y-3 shadow-xs">
                          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F5F5F7] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]">
                            <span className="font-mono text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                              aics-montalban-report.vercel.app
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0071E3] text-white text-[10px] font-bold shrink-0">
                              <Download className="w-3 h-3" />
                              Install
                            </span>
                          </div>
                          <div>
                            <p className="text-[13px] font-bold text-[#1D1D1F] dark:text-white">
                              Optional: Install on Desktop (Chrome / Edge)
                            </p>
                            <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                              {isTl
                                ? 'Gusto mo ng sariling icon sa desktop? I-click ang maliit na Install icon sa kanang dulo ng address bar ng Chrome o Edge.'
                                : 'Want a desktop app icon? Click the small Install icon on the right side of the Chrome or Edge address bar.'}
                            </p>
                          </div>
                        </div>
                        <div className="px-1">
                          <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                            {isTl
                              ? 'May built-in na Quick Exit [Esc] at 15-minute auto-logout para walang makasilip ng account mo.'
                              : 'Includes Quick Exit [Esc] and 15-minute auto-logout so nobody can peek at your session.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : deviceTab === 'android' ? (
                  <motion.div
                    key="android"
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.98 }}
                    transition={{ duration: 0.22, ease: EASE_APPLE }}
                    className="rounded-[28px] bg-white dark:bg-[#111827] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_18px_48px_-20px_rgba(0,0,0,0.08)] p-7 sm:p-10"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
                      <div className="lg:col-span-3 space-y-6">
                        <div>
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${ICON_TONE}`}>
                            <Smartphone className="w-3.5 h-3.5" />
                            Official Android App (.APK)
                          </span>
                          <h3 className="mt-3 text-[24px] sm:text-[28px] font-bold tracking-tight text-[#1D1D1F] dark:text-white">
                            Install the native app on your Android phone.
                          </h3>
                        </div>

                        <ol className="space-y-4">
                          {[
                            isTl
                              ? 'I-download at i-install ang AICS Android App (.APK) — hindi ito browser shortcut, totoong app ito.'
                              : 'Download and install the AICS Android App (.APK) — a real native app on your phone.',
                            isTl
                              ? 'Buksan ang app, mag-Sign In o gumawa ng account gamit ang iyong student information.'
                              : 'Open the app, then sign in or create your account using your student information.',
                            isTl
                              ? 'Mag-explore, magpadala ng concern, at tumanggap ng pribadong notifications mula sa Guidance.'
                              : 'Explore the portal, submit concerns, and receive discreet notifications from Guidance.',
                          ].map((step, i) => (
                            <li key={i} className="flex items-start gap-3.5">
                              <span className="w-7 h-7 rounded-full bg-[#0071E3] text-white text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <p className="text-[15px] leading-relaxed text-[#1D1D1F] dark:text-[#E5E5EA] font-medium">
                                {step}
                              </p>
                            </li>
                          ))}
                        </ol>

                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href="/aics-kalang-ba.apk"
                            download="AICS_Report_Concern.apk"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-[#1D1D1F] dark:bg-white hover:bg-[#333336] dark:hover:bg-[#E5E5EA] text-white dark:text-[#1D1D1F] text-[15px] font-bold shadow-md transition-all duration-150 active:scale-[0.97]"
                          >
                            <Download className="w-4 h-4" />
                            <span>Download Android App (.APK)</span>
                          </a>
                        </div>
                      </div>

                      <div className="lg:col-span-2 flex flex-col items-center">
                        {/* Realistic Android Hardware Phone Frame */}
                        <div className="relative w-full max-w-[300px] rounded-[40px] border-[8px] border-[#1D1D1F] dark:border-[#2C2C2E] bg-[#F5F5F7] dark:bg-[#0B1220] shadow-[0_28px_60px_-20px_rgba(0,113,227,0.28)] overflow-hidden transition-transform duration-300 ease-out hover:-translate-y-2 hover:-rotate-1">
                          {/* Punch-hole camera & status bar */}
                          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-bold text-[#1D1D1F] dark:text-white">
                            <span>9:41</span>
                            <span className="w-3 h-3 rounded-full bg-[#1D1D1F] dark:bg-black" />
                            <span className="opacity-70">5G</span>
                          </div>
                          {/* Browser bar */}
                          <div className="mx-3 mb-3 px-3 py-1.5 rounded-full bg-white dark:bg-[#162035] border border-black/[0.06] dark:border-white/[0.08] text-[10px] text-[#6E6E73] dark:text-[#98989D] truncate text-center">
                            aics-montalban-report.vercel.app
                          </div>
                          {/* Step 1: Download Pill */}
                          <div className="px-3.5 pb-3 space-y-2.5">
                            <div className="relative rounded-2xl bg-[#0071E3] text-white px-3 py-2.5 flex items-center justify-between shadow-sm">
                              <div className="flex items-center gap-2 min-w-0">
                                <Download className="w-3.5 h-3.5 shrink-0" />
                                <span className="text-[11px] font-bold truncate">AICS_Report_Concern.apk</span>
                              </div>
                              <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                                Step 1
                              </span>
                            </div>

                            {/* Step 2 & 3: Native Android Install Sheet */}
                            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-black/[0.08] dark:border-white/[0.1] p-3.5 shadow-md space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img src="/aics-logo.jpg" alt="AICS" className="w-8 h-8 rounded-xl object-cover ring-1 ring-black/10 shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-[11.5px] font-bold text-[#1D1D1F] dark:text-white truncate">AICS Report Concern</p>
                                    <p className="text-[9.5px] text-[#6E6E73] dark:text-[#98989D]">Native Android App</p>
                                  </div>
                                </div>
                                <span className="px-1.5 py-0.5 rounded-full bg-[#0071E3]/12 text-[#0071E3] dark:text-[#2997FF] text-[9px] font-extrabold uppercase shrink-0">
                                  Step 2
                                </span>
                              </div>
                              <p className="text-[10.5px] text-[#424245] dark:text-[#D1D1D6]">
                                {isTl ? 'Gusto mo bang i-install ang app na ito?' : 'Do you want to install this app?'}
                              </p>
                              <div className="flex items-center justify-end gap-2 pt-1">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                                  Cancel
                                </span>
                                <span className="px-3 py-1 rounded-full bg-[#0071E3] text-white text-[10px] font-bold shadow-xs ring-2 ring-[#0071E3]/30">
                                  Install · Step 3
                                </span>
                              </div>
                            </div>

                            {/* Security badge */}
                            <div className="rounded-xl bg-[#0071E3]/[0.08] dark:bg-[#2997FF]/12 px-3 py-2 flex items-center gap-2">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#2997FF] shrink-0" />
                              <span className="text-[10px] font-semibold text-[#0071E3] dark:text-[#2997FF] leading-tight">
                                {isTl ? 'Anti-screenshot + discreet alerts' : 'Anti-screenshot + discreet alerts'}
                              </span>
                            </div>
                          </div>
                          {/* Home bar */}
                          <div className="pb-2 pt-1 flex justify-center">
                            <span className="w-20 h-1 rounded-full bg-black/20 dark:bg-white/25" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="ios"
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.98 }}
                    transition={{ duration: 0.22, ease: EASE_APPLE }}
                    className="rounded-[28px] bg-white dark:bg-[#111827] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_18px_48px_-20px_rgba(0,0,0,0.08)] p-7 sm:p-10"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
                      <div className="lg:col-span-3 space-y-6">
                        <div>
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${ICON_TONE}`}>
                            <Smartphone className="w-3.5 h-3.5" />
                            iPhone & iPad (Safari)
                          </span>
                          <h3 className="mt-3 text-[24px] sm:text-[28px] font-bold tracking-tight text-[#1D1D1F] dark:text-white">
                            Add AICS Report Concern to your Home Screen.
                          </h3>
                        </div>

                        <ol className="space-y-4">
                          {[
                            isTl
                              ? 'Buksan ang website na ito gamit ang Safari browser sa iyong iPhone o iPad (hindi gumagana ang .APK sa iOS).'
                              : 'Open this website using Safari on your iPhone or iPad (iOS does not use .APK files).',
                            isTl
                              ? 'Pindutin ang Share button sa ibaba ng Safari, piliin ang "Add to Home Screen", at pindutin ang Add.'
                              : 'Tap the Share button at the bottom of Safari, choose "Add to Home Screen", then tap Add.',
                            isTl
                              ? 'Buksan ang icon sa Home Screen, mag-Sign In o gumawa ng account gamit ang iyong student information.'
                              : 'Open the icon from your Home Screen, then sign in or create your account using your student info.',
                          ].map((step, i) => (
                            <li key={i} className="flex items-start gap-3.5">
                              <span className="w-7 h-7 rounded-full bg-[#0071E3] text-white text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <p className="text-[15px] leading-relaxed text-[#1D1D1F] dark:text-[#E5E5EA] font-medium">
                                {step}
                              </p>
                            </li>
                          ))}
                        </ol>

                        <button
                          type="button"
                          onClick={onOpenPortal}
                          className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-gradient-to-b from-[#0A84FF] to-[#0062CC] hover:from-[#1A8CFF] hover:to-[#006EE6] text-white text-[15px] font-semibold shadow-md transition-all duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          <span>Open AICS Report Concern</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="lg:col-span-2 flex flex-col items-center">
                        {/* Realistic iPhone Hardware Frame (Safari Share -> Add to Home Screen) */}
                        <div className="relative w-full max-w-[300px] rounded-[42px] border-[8px] border-[#1D1D1F] dark:border-[#2C2C2E] bg-[#F5F5F7] dark:bg-[#0B1220] shadow-[0_28px_60px_-20px_rgba(0,113,227,0.28)] overflow-hidden transition-transform duration-300 ease-out hover:-translate-y-2 hover:rotate-1">
                          {/* Dynamic Island & iOS status bar */}
                          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-bold text-[#1D1D1F] dark:text-white">
                            <span>9:41</span>
                            <span className="w-16 h-4 rounded-full bg-[#1D1D1F] dark:bg-black" />
                            <span className="opacity-70">5G</span>
                          </div>
                          {/* Safari URL pill */}
                          <div className="mx-3 mb-2.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#162035] border border-black/[0.06] dark:border-white/[0.08] text-[10px] text-[#6E6E73] dark:text-[#98989D] truncate text-center">
                            aics-montalban-report.vercel.app
                          </div>

                          {/* iOS Share Sheet Card */}
                          <div className="px-3.5 pb-3 space-y-2.5">
                            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-black/[0.08] dark:border-white/[0.1] p-3.5 shadow-md space-y-2.5">
                              <div className="flex items-center justify-between pb-2 border-b border-black/[0.06] dark:border-white/[0.08]">
                                <div className="flex items-center gap-2 min-w-0">
                                  <img src="/aics-logo.jpg" alt="AICS" className="w-7 h-7 rounded-lg object-cover ring-1 ring-black/10 shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-bold text-[#1D1D1F] dark:text-white truncate">AICS Report Concern</p>
                                    <p className="text-[9.5px] text-[#6E6E73] dark:text-[#98989D]">Safari Share Sheet</p>
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-[#0071E3] text-white text-[9.5px] font-bold shrink-0">
                                  Add · Step 3
                                </span>
                              </div>

                              {/* Step 2: Add to Home Screen Highlighted Row */}
                              <div className="rounded-xl bg-[#0071E3]/10 dark:bg-[#2997FF]/15 border border-[#0071E3]/30 px-3 py-2 flex items-center justify-between gap-2 text-[#0071E3] dark:text-[#2997FF] text-[11px] font-bold">
                                <span className="whitespace-nowrap">Add to Home Screen</span>
                                <span className="px-2 py-0.5 rounded-md bg-[#0071E3] text-white text-[9px] font-extrabold uppercase whitespace-nowrap shrink-0">
                                  Step 2
                                </span>
                              </div>

                              <div className="px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] flex items-center justify-between text-[10.5px] text-[#6E6E73] dark:text-[#98989D]">
                                <span>Add to Reading List</span>
                                <span>›</span>
                              </div>
                            </div>

                            {/* Step 1: Safari Bottom Share Bar */}
                            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-black/[0.06] dark:border-white/[0.08] px-4 py-2 flex items-center justify-between text-[#6E6E73] dark:text-[#98989D]">
                              <span className="text-[11px]">‹</span>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0071E3] text-white text-[10px] font-bold shadow-xs">
                                <span>Share · Step 1</span>
                              </span>
                              <span className="text-[11px]">›</span>
                            </div>
                          </div>

                          {/* iOS Home Indicator */}
                          <div className="pb-2 pt-1 flex justify-center">
                            <span className="w-24 h-1 rounded-full bg-black/25 dark:bg-white/30" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </ScrollReveal>
          </div>
        </section>

        {/* ===================================================================
            BAND 4 (APPLE #F5F5F7): SYMMETRICAL 2x2 GUIDELINES (TITLE ON TOP)
        =================================================================== */}
        <section id="guidelines" className="min-h-[calc(100dvh-82px)] scroll-mt-[82px] flex flex-col justify-center py-20 px-5 sm:px-8 bg-transparent dark:bg-[#080E1C] border-t border-white/15 dark:border-white/[0.06]">
          <div className="max-w-[1680px] w-full mx-auto">
            <ScrollReveal direction="zoom" className="text-center max-w-4xl mx-auto mb-12">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#A5E8FF] dark:text-[#2997FF]">
                Usage Guidelines
              </p>
              <h2 className="mt-2 text-[30px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
                4 simple reminders before you report.
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-[#E1EDF8] dark:text-[#A1A1A6] max-w-2xl mx-auto">
                {isTl
                  ? 'Ginawa ang mga gabay na ito upang mapanatiling ligtas, mabilis, at tapat ang pagtulong ng Guidance Office sa bawat estudyante.'
                  : 'These guidelines keep the portal safe, respectful, and effective for every AICS Montalban student.'}
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {guidelines.map((g, idx) => {
                const Icon = g.icon;
                return (
                  <ScrollReveal key={idx} delay={idx * 110} direction={idx % 2 === 0 ? 'left' : 'right'}>
                    <div className={`h-full rounded-[24px] bg-white dark:bg-[#111827] border border-black/[0.07] dark:border-white/[0.09] p-7 flex items-start gap-4 shadow-[0_6px_20px_-14px_rgba(0,0,0,0.06)] ${INTERACTIVE_CARD}`}>
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${ICON_TONE}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[18px] font-bold text-[#1D1D1F] dark:text-white transition-colors duration-200 group-hover:text-[#0071E3] dark:group-hover:text-[#2997FF]">
                          {g.title}
                        </h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                          {g.body}
                        </p>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===================================================================
            BAND 5 (APPLE #F5F5F7): WIDE SYMMETRICAL FAQ ACCORDION (TITLE ON TOP)
        =================================================================== */}
        <section id="faq" className="min-h-[calc(100dvh-82px)] scroll-mt-[82px] flex flex-col justify-center pt-28 pb-20 px-5 sm:px-8 bg-transparent dark:bg-[#050914] border-t border-white/15 dark:border-white/[0.06]">
          <div className="max-w-[1680px] mx-auto w-full">
            <ScrollReveal direction="zoom" className="text-center max-w-4xl mx-auto mb-12">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#A5E8FF] dark:text-[#2997FF]">
                FAQ
              </p>
              <h2 className="mt-2 text-[30px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
                Frequently Asked Questions
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-[#E1EDF8] dark:text-[#A1A1A6] max-w-2xl mx-auto">
                {isTl
                  ? 'Mga sagot sa karaniwang tanong ng mga estudyante bago gumamit ng portal.'
                  : 'Quick answers to common student questions before getting started.'}
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                const panelId = `faq-panel-${idx}`;
                return (
                  <ScrollReveal key={idx} delay={idx * 90} direction="up">
                    <div
                      className={`group rounded-[22px] bg-white dark:bg-[#111827] border transition-[border-color,box-shadow,background-color] duration-200 overflow-hidden ${
                        isOpen
                          ? 'border-[#0071E3]/45 dark:border-[#2997FF]/45 shadow-[0_14px_32px_-14px_rgba(0,113,227,0.18)]'
                          : 'border-black/[0.07] dark:border-white/[0.09] hover:border-[#0071E3]/35 dark:hover:bg-[#142038]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-7 py-6 text-left flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <span className="text-[17px] sm:text-[18px] font-semibold text-[#1D1D1F] dark:text-white transition-colors duration-150 group-hover:text-[#0071E3] dark:group-hover:text-[#2997FF]">
                          {item.q}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-[transform,background-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                            isOpen
                              ? 'bg-[#0071E3] text-white rotate-180'
                              : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6] group-hover:bg-[#0071E3] group-hover:text-white'
                          }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </span>
                      </button>
                      <div
                        id={panelId}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                            <div className="px-7 pb-6 pt-0 text-[15px] sm:text-[16px] leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6]">
                              {item.a}
                            </div>
                          </div>
                        </div>
                      </div>
                    </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===================================================================
            FULL-BLEED EDGE-TO-EDGE DEEP NAVY CTA + FOOTER BAND (NO CARD)
        =================================================================== */}
        <footer className="relative overflow-hidden w-full bg-gradient-to-br from-[#071530] via-[#0E2A68] to-[#153E91] text-white">
          {/* Subtle AICS Montalban Campus Silhouette + Luminous Top Horizon Beam */}
          <img
            src="/aics-montalban-hero.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-[0.14] grayscale mix-blend-luminosity scale-105"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 85% at 50% 40%, rgba(14, 42, 104, 0.72) 0%, rgba(7, 21, 48, 0.94) 100%)',
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/60 to-transparent"
            aria-hidden="true"
          />

          {/* Centered Full-Bleed CTA Band */}
          <ScrollReveal direction="zoom" className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 pt-16 pb-14 text-center">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-sky-300">
              AICS Montalban · Guidance Office
            </p>
            <h2 className="mt-3 text-[30px] sm:text-[44px] font-bold tracking-[-0.03em] leading-[1.1]">
              Your Voice. Your Safety. One Platform.
            </h2>
            <p className="mt-3 text-[15px] sm:text-[17px] text-sky-100/85 max-w-xl mx-auto leading-relaxed">
              {isTl
                ? 'Buksan ang AICS Report Concern sa computer o i-download ang opisyal na Android app sa cellphone mo.'
                : 'Open AICS Report Concern on your computer, or download the official Android app on your phone.'}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={onOpenPortal}
                className="group hidden lg:inline-flex items-center justify-center gap-2.5 h-12 pl-7 pr-6 rounded-full bg-white hover:bg-[#F5F5F7] text-[#0B2259] text-[15px] font-bold shadow-[0_12px_30px_-8px_rgba(0,0,0,0.35)] transition-[transform,background] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <span>Open AICS Report Concern</span>
                <span className="w-6 h-6 rounded-full bg-[#0071E3]/12 text-[#0071E3] flex items-center justify-center transition-transform duration-150 group-hover:translate-x-1">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <a
                href="/aics-kalang-ba.apk"
                download="AICS_Report_Concern.apk"
                className="group lg:hidden inline-flex items-center justify-center gap-2.5 h-12 pl-7 pr-6 rounded-full bg-white hover:bg-[#F5F5F7] text-[#0B2259] text-[15px] font-bold shadow-[0_12px_30px_-8px_rgba(0,0,0,0.35)] transition-[transform,background] duration-150 active:scale-[0.97]"
              >
                <Download className="w-4 h-4 transition-transform duration-150 group-hover:translate-y-0.5" />
                <span>Download Android App (.APK)</span>
              </a>

              <a
                href="#access"
                onClick={(e) => handleSmoothNav(e, '#access')}
                className="group inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white/12 backdrop-blur-xl hover:bg-white/22 text-white border border-white/25 text-[14.5px] font-semibold transition-all duration-150 active:scale-[0.97]"
              >
                <span>View Access Guide</span>
                <ArrowUp className="w-3.5 h-3.5 opacity-80 transition-transform duration-150 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </ScrollReveal>

          {/* Structured 4-Column Enterprise Dark Footer */}
          <div className="relative z-10 bg-[#050D1E] border-t border-white/10">
            <div className="max-w-[1680px] w-full mx-auto px-5 sm:px-8 pt-12 pb-20 sm:pb-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-white/10">
                {/* Col 1: Brand & Mission */}
                <div className="lg:col-span-5 space-y-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src="/aics-logo.jpg"
                      alt="AICS Montalban"
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-white/20 shrink-0"
                    />
                    <div className="leading-tight">
                      <p className="text-[15.5px] font-bold tracking-tight text-white">
                        AICS Report Concern
                      </p>
                      <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-sky-300/90">
                        AICS Montalban · Guidance Office
                      </p>
                    </div>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-sky-100/70 max-w-md">
                    {isTl
                      ? 'Opisyal na plataporma ng AICS Montalban Guidance Office para sa pribado at ligtas na pag-report ng mga concern sa campus, live tracking, at 1-on-1 counselor chat.'
                      : 'Official AICS Montalban Guidance Office platform for private campus concern reporting, live status tracking, and confidential 1-on-1 counselor chat.'}
                  </p>
                  <p className="text-[12.5px] text-sky-100/55">
                    Rodriguez, Rizal · Office Days: Mon – Thu
                  </p>
                </div>

                {/* Col 2: Platform */}
                <div className="lg:col-span-2 space-y-3">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/90">
                    Platform
                  </p>
                  <ul className="space-y-2.5 text-[13.5px] text-sky-100/70">
                    {navItems.map((item) => (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          onClick={(e) => handleSmoothNav(e, item.href)}
                          className="hover:text-white transition-colors"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Col 3: Quick Actions */}
                <div className="lg:col-span-3 space-y-3">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/90">
                    Quick Actions
                  </p>
                  <ul className="space-y-2.5 text-[13.5px] text-sky-100/70">
                    <li className="hidden lg:block">
                      <button
                        type="button"
                        onClick={onOpenPortal}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        Open AICS Report Concern
                      </button>
                    </li>
                    <li>
                      <a
                        href="/aics-kalang-ba.apk"
                        download="AICS_Report_Concern.apk"
                        className="hover:text-white transition-colors"
                      >
                        Download Android App (.APK)
                      </a>
                    </li>
                    <li>
                      <a
                        href="#access"
                        onClick={(e) => {
                          setDeviceTab('ios');
                          handleSmoothNav(e, '#access');
                        }}
                        className="hover:text-white transition-colors"
                      >
                        iPhone / iPad (Safari Guide)
                      </a>
                    </li>
                  </ul>
                </div>

                {/* Col 4: Legal & Privacy */}
                <div className="lg:col-span-2 space-y-3">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/90">
                    Legal &amp; Privacy
                  </p>
                  <ul className="space-y-2.5 text-[13.5px] text-sky-100/70">
                    <li>
                      <button
                        type="button"
                        onClick={() => setLegalTab('privacy')}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setLegalTab('terms')}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        Terms of Use
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setLegalTab('privacy')}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        RA 10173 Data Privacy
                      </button>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Bottom Copyright Row */}
              <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-sky-100/55">
                <p>© 2026 Asian Institute of Computer Studies — Montalban Branch. All rights reserved.</p>
                <p>Protected under Republic Act No. 10173 (Data Privacy Act)</p>
              </div>
            </div>
          </div>
        </footer>
      </main>

      {/* Floating Back-to-Top Pill */}
      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18, ease: EASE_APPLE }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
            className="hidden sm:flex fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white shadow-lg items-center justify-center active:scale-[0.97] transition-colors cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>

      <PrivacyTerms open={!!legalTab} initialTab={legalTab ?? 'privacy'} isTl={isTl} onClose={() => setLegalTab(null)} />
    </div>
  );
};
