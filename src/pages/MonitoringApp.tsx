import React, { useState } from 'react';
import { Activity, ArrowLeft, Lock, Eye, EyeOff } from 'lucide-react';
import { UsageDashboard } from '../components/monitor/UsageDashboard';
import { soundFX } from '../services/soundEngine';
import { fetchMonitorAccounts } from '../services/monitoringService';

export const MonitoringApp: React.FC<{ onExit?: () => void }> = ({ onExit }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('aics_monitor_auth') === '1' && !!sessionStorage.getItem('aics_monitor_pass');
    } catch {
      return false;
    }
  });

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [checking, setChecking] = useState(false);


  // The password is checked by the database (bcrypt hash), so it is never written in this code.
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!username.trim() || !password.trim()) {
      setAuthError('Ilagay ang username at password.');
      return;
    }
    setChecking(true);
    const result = await fetchMonitorAccounts(password.trim());
    setChecking(false);
    if (result === null) {
      soundFX.playError();
      setAuthError('Hindi ma-check ang password ngayon. Check ang internet, tapos subukan ulit.');
      return;
    }
    if (result !== 'wrong') {
      try {
        sessionStorage.setItem('aics_monitor_auth', '1');
        sessionStorage.setItem('aics_monitor_pass', password.trim());
      } catch {}
      soundFX.playStepUnlock();
      setIsAuthenticated(true);
    } else {
      soundFX.playError();
      setAuthError('Maling username o password. Pakisubukan ulit.');
    }
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('aics_monitor_auth');
      sessionStorage.removeItem('aics_monitor_pass');
    } catch {}
    soundFX.playBackspace();
    setIsAuthenticated(false);
  };


  // LOGIN SCREEN (Strictly View-Only Guidance Telemetry)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-[#070D18] text-slate-100 flex flex-col justify-between p-4 sm:p-6 font-sans select-none">
        {/* Top Header */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Activity className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <p className="text-[14px] font-bold tracking-tight text-white">AICS SafeZone</p>
              <p className="text-[11px] font-medium text-slate-400">Monitoring System (View Only)</p>
            </div>
          </div>
          {onExit && (
            <button
              onClick={onExit}
              className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-slate-300 hover:text-white transition-all active:scale-[0.97]"
              title="Bumalik"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center Card */}
        <div className="w-full max-w-sm mx-auto my-auto">
          <div className="rounded-[24px] bg-[#0E1A2E]/90 border border-white/10 p-6 sm:p-7 shadow-2xl backdrop-blur-xl space-y-6">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-500/10 border border-sky-400/20 flex items-center justify-center text-sky-400 shadow-inner">
                <Lock className="w-6 h-6 stroke-[2]" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white pt-2">
                Guidance Telemetry
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                Puro panonood at pagsusuri lamang ng aktibidad, bagong users, at concern reports.
              </p>
            </div>

            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-slate-300 uppercase tracking-wider">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 focus:border-sky-500 text-sm text-white placeholder-slate-500 outline-none transition-all"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-slate-900/90 border border-slate-700/80 focus:border-sky-500 text-sm text-white placeholder-slate-500 outline-none transition-all"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-medium">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={checking}
                className="disabled:opacity-60 w-full h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm tracking-wide shadow-lg shadow-sky-500/25 active:scale-[0.97] transition-all flex items-center justify-center gap-2"
              >
                {checking ? 'Chine-check…' : 'Mag-sign In'}
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center pb-2">
          <p className="text-[11px] text-slate-500">
            AICS Montalban · SafeZone Confidential Monitoring Engine (View Only)
          </p>
        </div>
      </div>
    );
  }

  return <UsageDashboard onLogout={handleLogout} pass={(() => { try { return sessionStorage.getItem('aics_monitor_pass') ?? ''; } catch { return ''; } })()} />;
};

export default MonitoringApp;
