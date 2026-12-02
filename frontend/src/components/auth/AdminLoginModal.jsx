import React, { useState, useEffect } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Loader2,
  KeyRound,
  RefreshCw,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const { sendAdminOtp, verifyAdminOtp, adminAuthError, setAdminAuthError } = useAuth();

  // Steps: 'email' | 'otp'
  const [step, setStep] = useState('email');
  const [adminEmail, setAdminEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Countdowns in seconds
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(0);

  // Reset transient feedback when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setInfoMsg('');
      if (setAdminAuthError) setAdminAuthError(null);
    } else {
      setStep('email');
      setOtpCode('');
      setResendCooldown(0);
      setOtpExpirySeconds(0);
    }
  }, [isOpen, setAdminAuthError]);

  // 60-second resend cooldown & 5-minute OTP expiry timers
  useEffect(() => {
    if (!isOpen || (resendCooldown <= 0 && otpExpirySeconds <= 0)) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setOtpExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, resendCooldown, otpExpirySeconds]);

  if (!isOpen) return null;

  const formatCountdown = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid registered administrator email.');
      return;
    }

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');

    const res = await sendAdminOtp(cleanEmail);
    setIsSending(false);

    if (res.success) {
      setAdminEmail(cleanEmail);
      setOtpCode('');
      setStep('otp');
      setResendCooldown(res.cooldownSeconds || 60);
      setOtpExpirySeconds(res.expiresInSeconds || 300);
      setInfoMsg(res.message || 'If this email belongs to an active administrator, a 6-digit verification code has been sent.');
    } else {
      setErrorMsg(res.error || 'Unable to send verification code. Please try again.');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit numeric verification code.');
      return;
    }
    if (otpExpirySeconds <= 0 && step === 'otp') {
      setErrorMsg('Verification code has expired. Please request a new code.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');

    const res = await verifyAdminOtp(adminEmail, cleanOtp);
    setIsVerifying(false);

    if (res.success) {
      setInfoMsg('Verified! Opening shop dashboard...');
      setOtpCode('');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 350);
    } else {
      setErrorMsg(res.error || 'Invalid, expired, or unauthorized verification code.');
    }
  };

  const handleChangeEmail = () => {
    setStep('email');
    setOtpCode('');
    setErrorMsg('');
    setInfoMsg('');
    setResendCooldown(0);
    setOtpExpirySeconds(0);
    if (setAdminAuthError) setAdminAuthError(null);
  };

  const displayedError = errorMsg || adminAuthError;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-gray-900/45 backdrop-blur-xs transition-opacity"
      />

      <div className="relative bg-white w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-gray-200 z-10 my-4 animate-fadeIn">
        {/* Clean White Header */}
        <div className="bg-white px-6 pt-6 pb-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight">
              Admin Sign In
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Passwordless 6-digit email verification
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 bg-white space-y-4">
          {displayedError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-start gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Registered Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Enter registered administrator email"
                    autoComplete="email"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900 transition-colors"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                <span>{isSending ? 'Sending OTP...' : 'Send OTP'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between bg-gray-50 px-3 py-2.5 rounded-xl border border-gray-200">
                <div className="min-w-0 pr-2">
                  <span className="text-[11px] text-gray-500 block">Sending verification code to</span>
                  <span className="text-xs font-semibold text-gray-900 truncate block">{adminEmail}</span>
                </div>
                <button
                  type="button"
                  onClick={handleChangeEmail}
                  className="text-xs font-semibold text-gray-700 hover:text-gray-900 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change email</span>
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    6-Digit OTP Code
                  </label>
                  <span
                    className={`text-[11px] font-medium flex items-center gap-1 ${
                      otpExpirySeconds > 0 ? 'text-gray-600' : 'text-red-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {otpExpirySeconds > 0
                      ? `Expires in ${formatCountdown(otpExpirySeconds)}`
                      : 'Code expired'}
                  </span>
                </div>

                <div className="relative">
                  <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    autoComplete="one-time-code"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-sm tracking-[0.35em] font-mono text-gray-900 placeholder:text-gray-400 placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-gray-900 transition-colors"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isVerifying || otpCode.length !== 6 || otpExpirySeconds <= 0}
                className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>{isVerifying ? 'Verifying OTP...' : 'Verify OTP'}</span>
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={resendCooldown > 0 || isSending}
                  className="text-xs font-semibold text-gray-700 hover:text-gray-900 flex items-center gap-1.5 cursor-pointer disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                  <span>
                    {resendCooldown > 0
                      ? `Resend OTP in ${resendCooldown}s`
                      : 'Resend OTP'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
