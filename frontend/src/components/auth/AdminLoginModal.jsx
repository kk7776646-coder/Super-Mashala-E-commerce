import React, { useState, useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminLoginModal = ({ isOpen, onClose, onAdminSuccess }) => {
  const { sendAdminOtp, verifyAdminOtp, adminAuthError, setAdminAuthError } = useAuth();

  const [ownerEmail, setOwnerEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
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
      setOtpCode('');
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

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = ownerEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid registered owner email.');
      return;
    }

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');

    const res = await sendAdminOtp(cleanEmail);
    setIsSending(false);

    if (res.success) {
      setOwnerEmail(cleanEmail);
      setOtpSent(true);
      setResendCooldown(res.cooldownSeconds || 60);
      setOtpExpirySeconds(res.expiresInSeconds || 300);
      setInfoMsg(res.message || 'Verification code sent to your email.');
    } else {
      setErrorMsg(res.error || 'Unable to send verification code. Please check configuration and try again.');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);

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

    setIsVerifying(true);
    setErrorMsg('');

    const res = await verifyAdminOtp(cleanEmail, cleanOtp);
    setIsVerifying(false);

    if (res.success) {
      setInfoMsg('Verified! Opening dashboard...');
      setOtpCode('');
      setTimeout(() => {
        onClose();
        if (onAdminSuccess) onAdminSuccess();
      }, 300);
    } else {
      setErrorMsg(res.error || 'Invalid, expired, or unauthorized verification code.');
    }
  };

  const displayedError = errorMsg || adminAuthError;
  const inputClass =
    'w-full px-3.5 py-2.5 bg-[#FAF8F4] border border-[#DDD7CD] rounded-lg text-sm text-[#1E241E] placeholder:text-[#7B7F79] focus:outline-none focus:border-[#222B22] transition-colors';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1A201A]/45 backdrop-blur-xs transition-opacity"
      />

      <div className="relative bg-[#F5F1EA] w-full max-w-[400px] max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-[#E3DDD2] z-10 my-4 animate-fadeIn">
        {/* Top-right Close */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-[#6E736C] hover:text-[#1E241E] hover:bg-[#EAE4D9] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-7 pt-8 pb-7 space-y-4">
          {/* Exact serif centered heading: "Owner Login" */}
          <h3 className="font-serif text-[26px] sm:text-[28px] font-normal text-[#1E241E] tracking-tight text-center leading-tight">
            Owner Login
          </h3>

          {displayedError && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-start gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Stacked vertical Email + Send OTP section matching reference Image 2 */}
          <form onSubmit={handleSendOtp} className="space-y-3">
            <input
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="Owner email"
              autoComplete="email"
              className={inputClass}
              required
            />

            <button
              type="submit"
              disabled={isSending || resendCooldown > 0}
              className="w-full py-2.5 bg-[#222B22] hover:bg-[#2E382E] text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSending && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSending ? 'Sending OTP...' : 'Send OTP'}</span>
            </button>
          </form>

          <div className="border-t border-[#E2DDD4]" />

          {/* Stacked vertical 6-digit OTP + Verify & Continue section matching reference Image 2 */}
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Six-digit OTP verification"
              autoComplete="one-time-code"
              className={`${inputClass} tabular-nums`}
            />

            <button
              type="submit"
              disabled={isVerifying || otpCode.length !== 6}
              className="w-full py-2.5 bg-[#222B22] hover:bg-[#2E382E] text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isVerifying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isVerifying ? 'Verifying...' : 'Verify & Continue'}</span>
            </button>
          </form>

          {/* Bottom Resend OTP link + 00:00 timer matching reference Image 2 */}
          <div className="text-center space-y-1 pt-0.5">
            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={isSending || resendCooldown > 0}
                className="text-[#222B22] underline hover:opacity-80 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Resend OTP
              </button>
              <span className="tabular-nums font-medium text-[#222B22]">
                {formatCountdown(resendCooldown)}
              </span>
            </div>

            {otpSent && (
              <p className={`text-[11px] tabular-nums ${otpExpirySeconds > 0 ? 'text-[#6E736C]' : 'text-red-600 font-medium'}`}>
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
