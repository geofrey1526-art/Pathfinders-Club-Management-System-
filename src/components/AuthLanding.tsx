import React, { useState } from 'react';
import { Award, CalendarDays, MessageSquare, ShieldCheck, Smartphone } from 'lucide-react';
import { BrandMark, PATHFINDER_LOGO_URL } from './BrandMark';
import { usePWAInstall } from '../lib/pwa';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({ onSignIn, signingIn, authError }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full max-w-[1280px] mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <BrandMark />
        <div className="flex items-center gap-3 shrink-0">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Install App
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Add to Home
            </button>
          )}
          <button
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-6 lg:py-10 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-6 space-y-8">
            <div className="space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-slate-200 p-1.5 shrink-0 flex items-center justify-center shadow-xs">
                  <img
                    src={PATHFINDER_LOGO_URL}
                    alt="Pathfinder Club emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[#14532d]">
                    Pathfinders Club Management System
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Official Club Portal
                  </p>
                </div>
              </div>
              <h1
                className="font-display font-bold text-slate-900 leading-[1.08] tracking-tight"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                Every member, badge, payment, and camporee in one place.
              </h1>
              <p className="text-[15px] leading-relaxed text-slate-600 max-w-lg">
                A unified portal built for Pathfinder leaders, youth members, and guardians across
                iOS, Android, Windows, macOS, and Linux. Track daily devotions, honor progress,
                club dues, announcements, live chat, and upcoming events.
              </p>
            </div>

            <div className="space-y-4">
              {authError && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {authError}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#fff"
                      d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.72 4.72 0 0 1-2.04 3.1v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.47Z"
                    />
                    <path
                      fill="#fde68a"
                      d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.91.61-2.09.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10 10 0 0 0 12 22Z"
                    />
                    <path
                      fill="#d1fae5"
                      d="M6.26 13.73A5.97 5.97 0 0 1 5.94 12c0-.6.11-1.18.32-1.73V7.63H2.85A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.37l3.18-2.64Z"
                    />
                    <path
                      fill="#bbf7d0"
                      d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2A10 10 0 0 0 2.85 7.63l3.41 2.64C7.07 7.85 9.33 6.05 12 6.05Z"
                    />
                  </svg>
                  {signingIn ? 'Connecting account...' : 'Continue with Google'}
                </button>
                <span className="text-xs text-slate-500">
                  Leaders, Pathfinders &amp; Guardians
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden bg-slate-900 min-h-[280px] sm:min-h-[380px] lg:min-h-[460px]">
            <img
              src="/src/assets/images/hero_camporee_1798669268066.jpg"
              alt="Pathfinders camporee tents pitched near a mountain lake at sunrise"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8">
              <p className="text-xs font-medium text-amber-300 tracking-wide">
                Cross-Platform Progressive Web App
              </p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-white mt-1 max-w-md leading-snug">
                Built for camporees in the field and family planning at home.
              </p>
            </div>
          </div>
        </div>

        <section className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1.5">
            <Award className="w-4 h-4 text-[#14532d]" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Devotions &amp; Badges
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Log daily scripture reflections, track streaks, and verify progressive class honors.
            </p>
          </div>
          <div className="space-y-1.5">
            <ShieldCheck className="w-4 h-4 text-[#14532d]" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Guardian-Linked Accounts
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Private member accounts and payment histories visible only to the family and club admins.
            </p>
          </div>
          <div className="space-y-1.5">
            <MessageSquare className="w-4 h-4 text-[#14532d]" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Announcements &amp; Chat
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Real-time club channels and pinned notices delivered instantly to every member.
            </p>
          </div>
          <div className="space-y-1.5">
            <CalendarDays className="w-4 h-4 text-[#14532d]" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Calendar &amp; Push Alerts
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              RSVP to meetings and camporees, export to your OS calendar, and enable device alerts.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1280px] mx-auto px-6 py-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>Pathfinders Club Management System</span>
        <span>Works on Android · iOS · Windows · macOS · Linux · ChromeOS</span>
      </footer>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Install on iPhone or iPad
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
              <br />
              3. Open Pathfinders from your Home Screen like a native app.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
