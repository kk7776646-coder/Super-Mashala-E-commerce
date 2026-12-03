import React, { useState, useEffect, useRef } from 'react';
import { X, AlertCircle, CheckCircle2, Loader2, Mail, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const { sendAdminOtp, verifyAdminOtp, adminAuthError, setAdminAuthError } = useAuth();

  const [ownerEmail, setOwnerEmail] = useState('');
  const [otpTargetEmail, setOtpTargetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Synchronous locks prevent rapid double-clicks / double Enter submits from firing twice
  const sendingLockRef = useRef(false);
  const verifyingLockRef = useRef(false);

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
      sendingLockRef.current = false;
      verifyingLockRef.current = false;
      setOtpCode('');
      setOtpTargetEmail('');
      setOtpSent(false);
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

  const handleEmailChange = (e) => {
    const nextVal = e.target.value;
    setOwnerEmail(nextVal);
    if (otpSent && nextVal.trim().toLowerCase() !== otpTargetEmail) {
      setOtpSent(false);
      setOtpTargetEmail('');
      setOtpCode('');
      setInfoMsg('');
      setErrorMsg('');
    }
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (sendingLockRef.current || isSending || resendCooldown > 0) return;

    const cleanEmail = ownerEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid registered owner email.');
      return;
    }

    sendingLockRef.current = true;
    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');

    try {
      const res = await sendAdminOtp(cleanEmail);
      if (res.success) {
        setOwnerEmail(cleanEmail);
        setOtpTargetEmail(cleanEmail);
        setOtpCode(''); // Clear any outdated OTP so user enters the newest 6-digit code
        setOtpSent(true);
        setResendCooldown(res.cooldownSeconds || 60);
        setOtpExpirySeconds(res.expiresInSeconds || 300);
        setInfoMsg(res.message || 'Verification code sent to your email.');
      } else {
        setErrorMsg(res.error || 'Unable to send verification code. Please check configuration and try again.');
      }
    } finally {
      sendingLockRef.current = false;
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (verifyingLockRef.current || isVerifying) return;

    const cleanEmail = (otpTargetEmail || ownerEmail).trim().toLowerCase();
    const cleanOtp = otpCode.trim().replace(/\D/g, '').slice(0, 6);

    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter your registered owner email.');
      return;
    }
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit numeric verification code.');
      return;
    }
    if (otpSent && otpExpirySeconds <= 0) {
      setErrorMsg('Verification code has expired. Please click Resend OTP.');
      return;
    }

    verifyingLockRef.current = true;
    setIsVerifying(true);
    setErrorMsg('');

    try {
      const res = await verifyAdminOtp(cleanEmail, cleanOtp);
      if (res.success) {
        setInfoMsg('Verified! Opening dashboard...');
        setOtpCode('');
        setTimeout(() => {
          onClose();
          if (onAdminSuccess) onAdminSuccess();
        }, 300);
      } else {
        setErrorMsg(res.error || 'Unable to verify code. Please check the error details and try again.');
      }
    } finally {
      verifyingLockRef.current = false;
      setIsVerifying(false);
    }
  };

  const displayedError = errorMsg || adminAuthError;
  const inputClass =
    'w-full pl-10 pr-3.5 py-2.5 bg-brand-card border border-brand-border rounded-lg text-sm font-sans text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-primary transition-colors [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#FFFDF8]';
  const primaryButtonClass =
    'w-full py-2.5 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-sm font-sans font-semibold rounded-lg transition-colors shadow-button flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-brand-secondary/55 backdrop-blur-xs transition-opacity"
      />

      <div className="relative bg-brand-cream w-full max-w-[410px] max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-brand-border z-10 my-4 animate-fadeIn">
        {/* Top-right Close */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-brand-muted hover:text-brand-secondary hover:bg-brand-surface transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-7 pt-7 pb-7 space-y-4">
          {/* Header with subtle store shield emblem */}
          <div className="text-center space-y-1">
            <div className="mx-auto w-10 h-10 rounded-xl bg-brand-surface border border-brand-border flex items-center justify-center text-brand-primary mb-2">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-sans text-2xl font-bold text-brand-secondary tracking-tight leading-tight">
              Owner Login
            </h3>
            <p className="text-xs text-brand-muted">
              Sign in with your registered store owner email
            </p>
          </div>

          {displayedError && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-start gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Email Label + Icon + Input + Send OTP */}
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="owner-login-email"
                className="flex items-center gap-1.5 text-xs font-semibold text-brand-secondary"
              >
                <Mail className="w-3.5 h-3.5 text-brand-primary" />
                <span>Owner Email Address</span>
              </label>
              <div className="relative group">
                <Mail className="w-4 h-4 text-brand-muted group-focus-within:text-brand-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="owner-login-email"
                  type="email"
                  value={ownerEmail}
                  onChange={handleEmailChange}
                  placeholder="Enter registered owner email"
                  autoComplete="email"
                  className={inputClass}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSending || resendCooldown > 0}
              className={primaryButtonClass}
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              <span>{isSending ? 'Sending OTP...' : 'Send OTP'}</span>
            </button>
          </form>

          <div className="border-t border-brand-border" />

          {/* OTP Label + Icon + 6-digit Input + Verify & Continue */}
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="owner-login-otp"
                  className="flex items-center gap-1.5 text-xs font-semibold text-brand-secondary"
                >
                  <KeyRound className="w-3.5 h-3.5 text-brand-primary" />
                  <span>6-Digit Verification Code</span>
                </label>
                <span className="text-[11px] font-medium text-brand-muted">
                  Check email inbox
                </span>
              </div>
              <div className="relative group">
                <KeyRound className="w-4 h-4 text-brand-muted group-focus-within:text-brand-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="owner-login-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP code"
                  autoComplete="one-time-code"
                  className={`${inputClass} tracking-[0.18em] font-semibold tabular-nums placeholder:tracking-normal placeholder:font-normal`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying || otpCode.length !== 6}
              className={primaryButtonClass}
            >
              {isVerifying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>{isVerifying ? 'Verifying...' : 'Verify & Continue'}</span>
            </button>
          </form>

          {/* Bottom Resend OTP link + 00:00 timer */}
          <div className="text-center space-y-1 pt-0.5">
            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={isSending || resendCooldown > 0}
                className="font-semibold text-brand-primary underline hover:text-brand-primary-dark cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Resend OTP
              </button>
              <span className="tabular-nums font-semibold text-brand-secondary">
                {formatCountdown(resendCooldown)}
              </span>
            </div>

            {otpSent && (
              <p className={`text-[11px] tabular-nums ${otpExpirySeconds > 0 ? 'text-brand-muted' : 'text-red-600 font-semibold'}`}>
                {otpExpirySeconds > 0
                  ? `Code valid for ${formatCountdown(otpExpirySeconds)}`
                  : 'Code expired — click Resend OTP'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
