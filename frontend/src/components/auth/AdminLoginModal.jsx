import React, { useState, useEffect } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
  KeyRound,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const {
    loginAdminWithCredentials,
    loginAdminWithGoogleOAuth,
    requestAdminPasswordReset,
    updateRecoveredAdminPassword,
    isAdminPasswordRecovery,
    adminAuthError,
  } = useAuth();

  // Modes: 'login' | 'reset_password' | 'recovery_update'
  const [viewMode, setViewMode] = useState('login');

  // Login form state
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authStatus, setAuthStatus] = useState(null);
  const [successNotice, setSuccessNotice] = useState('');

  // Password recovery state (Supabase email link)
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  useEffect(() => {
    if (isAdminPasswordRecovery) {
      setViewMode('recovery_update');
    }
  }, [isAdminPasswordRecovery]);

  if (!isOpen) return null;

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    const cleanId = adminIdentifier.trim().toLowerCase();
    const cleanPass = adminPassword.trim();

    if (!cleanId) {
      setAuthStatus('Please enter an admin email or phone number.');
      return;
    }

    if (!cleanPass) {
      setAuthStatus('Please enter your password.');
      return;
    }

    setIsVerifying(true);
    setAuthStatus(null);
    setSuccessNotice('');

    const result = await loginAdminWithCredentials(cleanId, cleanPass);
    setIsVerifying(false);

    if (result.success) {
      setAuthStatus('SUCCESS');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 500);
    } else {
      setAuthStatus(result.error || 'Invalid credentials.');
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthStatus(null);
    setSuccessNotice('');
    setIsGoogleLoading(true);
    const res = await loginAdminWithGoogleOAuth();
    if (!res.success) {
      setIsGoogleLoading(false);
      setAuthStatus(res.error || 'Could not start Google sign-in.');
    }
  };

  const handleRequestResetLink = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    const cleanId = resetIdentifier.trim().toLowerCase();
    if (!cleanId) {
      setResetError('Please enter your administrator email or phone number.');
      return;
    }

    setIsVerifying(true);
    const res = await requestAdminPasswordReset(cleanId);
    setIsVerifying(false);

    if (res.success) {
      setResetSuccess(res.message || 'Password reset link sent to your registered administrator email.');
    } else {
      setResetError(res.error || 'Unable to send password reset link.');
    }
  };

  const handleRecoveryUpdate = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (!newAdminPassword || newAdminPassword.length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setResetError('Passwords do not match.');
      return;
    }

    setIsVerifying(true);
    const res = await updateRecoveredAdminPassword(newAdminPassword);
    setIsVerifying(false);

    if (res.success) {
      setResetSuccess(res.message || 'Password updated successfully.');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 800);
    } else {
      setResetError(res.error || 'Could not update password.');
    }
  };

  const modalTitle =
    viewMode === 'recovery_update'
      ? 'Set New Admin Password'
      : viewMode === 'reset_password'
        ? 'Reset Admin Password'
        : 'Admin Sign In';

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
            {modalTitle}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 bg-white space-y-4">
          {successNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span className="font-medium">{successNotice}</span>
            </div>
          )}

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

          {viewMode === 'login' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleAdminGoogleLogin}
                disabled={isGoogleLoading}
                className="w-full py-2.5 px-4 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold rounded-xl border border-gray-300 shadow-xs flex items-center justify-center gap-3 transition-all hover:border-gray-400 cursor-pointer disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-gray-700" />
                ) : (
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                )}
                <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="flex-1 border-t border-gray-200" />
                <span className="text-[11px] font-medium text-gray-400 uppercase">or</span>
                <div className="flex-1 border-t border-gray-200" />
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Email or Phone Number
                  </label>
                  <input
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    value={adminIdentifier}
                    onChange={(e) => setAdminIdentifier(e.target.value)}
                    placeholder="Enter admin email or phone number"
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-gray-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('reset_password');
                        setResetIdentifier(adminIdentifier || '');
                        setResetError('');
                        setResetSuccess('');
                        setAuthStatus(null);
                      }}
                      className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="current-password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 pr-10"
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
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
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
          )}

          {viewMode === 'reset_password' && (
            <div className="space-y-4 animate-fadeIn">
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setResetError('');
                  setResetSuccess('');
                }}
                className="text-xs text-gray-600 hover:text-gray-900 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>

              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
                  <span>{resetSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRequestResetLink} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Authorized Admin Email or Phone Number *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="Enter registered email or phone number"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifying}
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isVerifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Reset Link...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Password Reset Link</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {viewMode === 'recovery_update' && (
            <form onSubmit={handleRecoveryUpdate} className="space-y-3.5 animate-fadeIn">
              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
                  <span>{resetSuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  New Password (min 6 characters) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full pl-9 pr-10 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:border-gray-900"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:border-gray-900"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isVerifying ? 'Updating...' : 'Save New Password'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
export default AdminLoginModal;
