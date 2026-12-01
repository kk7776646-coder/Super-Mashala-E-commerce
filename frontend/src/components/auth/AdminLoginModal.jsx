import React, { useState, useEffect } from 'react';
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
  Loader2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const {
    loginAdminWithPhone,
    sendAdminResetOtp,
    verifyAdminResetOtp,
    resetAdminPasswordWithOtpToken,
    adminAuthError,
  } = useAuth();

  // Modes: 'login' | 'forgot_phone' | 'forgot_otp' | 'forgot_new_password'
  const [viewMode, setViewMode] = useState('login');

  // Phone + Password Login State (strictly never prefilled/hardcoded)
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authStatus, setAuthStatus] = useState(null);
  const [successNotice, setSuccessNotice] = useState('');

  // Forgot Password SMS OTP State
  const [resetPhone, setResetPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [verifiedResetToken, setVerifiedResetToken] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetInfo, setResetInfo] = useState('');

  // Resend OTP cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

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
    setSuccessNotice('');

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

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setResetError('');
    setResetInfo('');
    const cleanPhone = resetPhone.trim();
    if (!cleanPhone) {
      setResetError('Please enter your registered phone number.');
      return;
    }

    setIsVerifying(true);
    const res = await sendAdminResetOtp(cleanPhone);
    setIsVerifying(false);

    if (res.success) {
      setResetInfo(res.message || 'Verification code sent.');
      setCooldown(res.cooldownSeconds || 60);
      setOtpCode('');
      setViewMode('forgot_otp');
    } else {
      setResetError(res.error || 'Unable to send OTP.');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetInfo('');
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setResetError('Please enter the 6-digit SMS OTP code.');
      return;
    }

    setIsVerifying(true);
    const res = await verifyAdminResetOtp(resetPhone.trim(), cleanOtp);
    setIsVerifying(false);

    if (res.success && res.resetToken) {
      setVerifiedResetToken(res.resetToken);
      setResetInfo(res.message || 'Phone verified. Set your new password.');
      setViewMode('forgot_new_password');
    } else {
      setResetError(res.error || 'Invalid or expired OTP code.');
    }
  };

  const handleSaveNewPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetInfo('');

    if (!newAdminPassword || newAdminPassword.length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setResetError('Passwords do not match.');
      return;
    }

    setIsVerifying(true);
    const res = await resetAdminPasswordWithOtpToken(verifiedResetToken, newAdminPassword);
    setIsVerifying(false);

    if (res.success) {
      setVerifiedResetToken('');
      setOtpCode('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setAdminPhone(resetPhone.trim());
      setAdminPassword('');
      setSuccessNotice(res.message || 'Password updated. Please sign in with your new password.');
      setViewMode('login');
    } else {
      setResetError(res.error || 'Could not update password.');
    }
  };

  const isForgotMode = viewMode !== 'login';
  const modalTitle =
    viewMode === 'forgot_new_password'
      ? 'Set New Password'
      : viewMode === 'forgot_otp'
        ? 'Verify SMS OTP'
        : viewMode === 'forgot_phone'
          ? 'Forgot Password'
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
            type="button"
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

          {!isForgotMode && displayedAuthError && (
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

          {/* LOGIN FORM: PHONE + PASSWORD */}
          {viewMode === 'login' && (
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
                    placeholder="Enter 10-digit or +91 phone number"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('forgot_phone');
                      setResetPhone(adminPhone.trim());
                      setResetError('');
                      setResetInfo('');
                      setAuthStatus(null);
                      setSuccessNotice('');
                    }}
                    className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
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
          )}

          {/* FORGOT PASSWORD: 3-STEP SMS OTP FLOW */}
          {isForgotMode && (
            <div className="space-y-4 animate-fadeIn">
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setResetError('');
                  setResetInfo('');
                  setOtpCode('');
                  setVerifiedResetToken('');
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

              {resetInfo && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
                  <span>{resetInfo}</span>
                </div>
              )}

              {/* Step 1: Registered Phone Number */}
              {viewMode === 'forgot_phone' && (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Registered Phone Number *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        inputMode="tel"
                        value={resetPhone}
                        onChange={(e) => setResetPhone(e.target.value)}
                        placeholder="Enter 10-digit or +91 phone number"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-gray-900"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying}
                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      <>
                        <span>Send OTP</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Step 2: 6-Digit SMS OTP Verification */}
              {viewMode === 'forgot_otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-gray-700">
                        6-Digit SMS OTP *
                      </label>
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={cooldown > 0 || isVerifying}
                        className="text-xs font-semibold text-gray-600 hover:text-gray-900 disabled:text-gray-400 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {cooldown > 0 ? `Resend OTP (${cooldown}s)` : 'Resend OTP'}
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-mono tracking-[0.3em] text-center text-gray-900 outline-none focus:border-gray-900"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying || otpCode.length !== 6}
                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify OTP</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Step 3: Set New Password */}
              {viewMode === 'forgot_new_password' && (
                <form onSubmit={handleSaveNewPassword} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      New Password (min 6 characters) *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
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
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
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
                        autoComplete="new-password"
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
                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Update Password</span>
                      </>
                    )}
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
