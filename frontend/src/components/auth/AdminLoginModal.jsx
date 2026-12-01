import React, { useState } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Phone,
  ShieldCheck,
  Loader2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const { loginAdminWithPhone, adminAuthError } = useAuth();

  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authStatus, setAuthStatus] = useState(null);

  if (!isOpen) return null;

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    const cleanPhone = adminPhone.trim();
    const cleanPass = adminPassword.trim();

    if (!cleanPhone) {
      setAuthStatus('Please enter your registered phone number.');
      return;
    }
    if (!cleanPass) {
      setAuthStatus('Please enter your password.');
      return;
    }

    setIsVerifying(true);
    setAuthStatus(null);

    const result = await loginAdminWithPhone(cleanPhone, cleanPass);
    setIsVerifying(false);

    if (result.success) {
      setAuthStatus('SUCCESS');
      setAdminPassword('');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 450);
    } else {
      setAuthStatus(result.error || 'Invalid credentials.');
    }
  };

  const displayedAuthError = authStatus && authStatus !== 'SUCCESS' ? authStatus : adminAuthError;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-gray-900/45 backdrop-blur-xs transition-opacity"
      />

      <div className="relative bg-white w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-gray-200 z-10 my-4 animate-fadeIn">
        {/* Clean Minimal White Header */}
        <div className="bg-white px-6 pt-6 pb-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900 tracking-tight">
            Admin Sign In
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 bg-white space-y-4">
          {displayedAuthError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{displayedAuthError}</span>
            </div>
          )}

          {authStatus === 'SUCCESS' && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              <span className="font-semibold">Signed in successfully.</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  inputMode="tel"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="tel"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="Enter registered phone number"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="current-password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-9 pr-10 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
export default AdminLoginModal;
