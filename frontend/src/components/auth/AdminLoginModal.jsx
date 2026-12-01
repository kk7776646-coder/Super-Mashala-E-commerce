import React, { useState } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  Phone,
  KeyRound,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const { loginAdminWithGoogle, resetAdminPasswordWithOtp } = useAuth();

  // Modes: 'login', 'reset_password'
  const [viewMode, setViewMode] = useState('login');

  // Login form state
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authStatus, setAuthStatus] = useState(null);
  const [successNotice, setSuccessNotice] = useState('');

  // Password reset state
  const [resetStep, setResetStep] = useState(1);
  const [resetPhone, setResetPhone] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState('');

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

    const result = await loginAdminWithGoogle(null, cleanId, cleanPass);
    setIsVerifying(false);

    if (result.success) {
      setAuthStatus('SUCCESS');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 600);
    } else {
      setAuthStatus(result.error || 'Invalid credentials.');
    }
  };

  const handleRequestOtp = (e) => {
    e.preventDefault();
    setResetError('');
    const cleanPhone = resetPhone.trim();
    if (!cleanPhone || cleanPhone.length < 10) {
      setResetError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setResetError('Password recovery is unavailable until an OTP provider is configured.');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');

    if (!resetOtp.trim()) {
      setResetError('Please enter the verification OTP.');
      return;
    }

    if (newMasterPassword !== confirmMasterPassword) {
      setResetError('New passwords do not match.');
      return;
    }

    if (newMasterPassword.length < 4) {
      setResetError('Password must be at least 4 characters long.');
      return;
    }

    setIsVerifying(true);
    const res = await resetAdminPasswordWithOtp(resetPhone.trim(), resetOtp.trim(), newMasterPassword.trim());
    setIsVerifying(false);

    if (res.success) {
      setSuccessNotice('Password updated. You can now sign in.');
      setAdminIdentifier(resetPhone.trim());
      setViewMode('login');
      setResetStep(1);
      setNewMasterPassword('');
      setConfirmMasterPassword('');
      setResetOtp('');
    } else {
      setResetError(res.error || 'Password reset failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-gray-900/45 backdrop-blur-xs transition-opacity"
      />

      <div data-lenis-prevent className="relative bg-white w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-gray-200 z-10 my-4 animate-fadeIn">
        {/* Clean Minimal White Header */}
        <div className="bg-white px-6 pt-6 pb-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900 tracking-tight">
            {viewMode === 'login' ? 'Admin Sign In' : 'Reset Password'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* White Body */}
        <div className="p-6 bg-white space-y-4">
          {successNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span className="font-medium">{successNotice}</span>
            </div>
          )}

          {(authStatus && authStatus !== 'SUCCESS') && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{authStatus}</span>
            </div>
          )}

          {authStatus === 'SUCCESS' && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              <span className="font-semibold">Signed in successfully.</span>
            </div>
          )}

          {viewMode === 'login' ? (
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
                  placeholder="Enter email or phone number"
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
                      setResetStep(1);
                      setResetPhone(adminIdentifier.includes('@') ? '' : adminIdentifier || '');
                      setResetError('');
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
                  <span>Signing in...</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4 animate-fadeIn">
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setResetError('');
                }}
                className="text-xs text-gray-600 hover:text-gray-900 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </button>

              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetStep === 1 ? (
                <form onSubmit={handleRequestOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Registered Mobile Number *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        value={resetPhone}
                        onChange={(e) => setResetPhone(e.target.value)}
                        placeholder="Enter 10-digit mobile number"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900 font-mono"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Send Verification Code</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      OTP Code *
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value)}
                      placeholder="4-digit OTP"
                      className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 outline-none focus:border-gray-900 font-mono text-center tracking-widest"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      New Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newMasterPassword}
                        onChange={(e) => setNewMasterPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:border-gray-900 pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1"
                        tabIndex={-1}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      value={confirmMasterPassword}
                      onChange={(e) => setConfirmMasterPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:border-gray-900"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying}
                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{isVerifying ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AdminLoginModal;
