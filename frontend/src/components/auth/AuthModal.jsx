import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  MapPin,
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
  Building2,
  LogOut,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  KeyRound,
  Edit3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserAvatar } from '../common/UserAvatar';

export const AuthModal = ({ isOpen, onClose, onAuthSuccess, initialMode = 'login' }) => {
  const {
    user,
    login,
    register,
    loginWithGoogle,
    resetPassword,
    updatePassword,
    changeCustomerPassword,
    updateProfile,
    logoutCustomer,
    authError,
    setAuthError,
    isPasswordRecovery,
    isInvalidResetLink,
    setIsInvalidResetLink,
  } = useAuth();

  // Mode: 'login' | 'register' | 'forgot_password' | 'update_password'
  const [mode, setMode] = useState(initialMode);
  // Logged-in account tab: 'profile' | 'security'
  const [accountTab, setAccountTab] = useState('profile');

  // Login states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register states
  const [regData, setRegData] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    shopName: '',
    password: '',
    confirmPassword: '',
    deliveryAddress: '',
    city: 'Thane, Mumbai',
    areaLocality: 'Ulhasnagar-05',
  });
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  // Forgot / Update password states
  const [forgotEmail, setForgotEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Logged-in Customer Security & Profile edit states
  const [currAccountPass, setCurrAccountPass] = useState('');
  const [newAccountPass, setNewAccountPass] = useState('');
  const [confirmAccountPass, setConfirmAccountPass] = useState('');
  const [showAccountPass, setShowAccountPass] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState({ type: '', text: '' });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    shopName: '',
    mobileNumber: '',
    deliveryAddress: '',
  });
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  // Feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [localError, setLocalError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('update_password');
    } else if (isInvalidResetLink) {
      setMode('forgot_password');
    }
  }, [isPasswordRecovery, isInvalidResetLink]);

  useEffect(() => {
    if (isOpen) {
      setLocalError('');
      setSuccessMessage('');
      setSecurityFeedback({ type: '', text: '' });
      setProfileFeedback({ type: '', text: '' });
      setIsEditingProfile(false);
      if (!isInvalidResetLink && setAuthError) {
        setAuthError(null);
      }
    }
  }, [isOpen, isInvalidResetLink, setAuthError]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setSuccessMessage('');

    if (!loginEmail.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (!loginPassword) {
      setLocalError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    const res = await login(loginEmail, loginPassword);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMessage('Signed in successfully.');
      setTimeout(() => {
        if (onAuthSuccess) onAuthSuccess();
        onClose();
      }, 600);
    } else {
      setLocalError(res.error || 'Invalid email or password.');
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError('');
    setSuccessMessage('');
    setIsGoogleLoading(true);

    const res = await loginWithGoogle();
    if (!res.success) {
      setIsGoogleLoading(false);
      setLocalError(res.error || 'Failed to initialize Google sign-in.');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setSuccessMessage('');

    if (!regData.fullName.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (!regData.email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (!regData.password) {
      setLocalError('Please choose a password.');
      return;
    }
    if (regData.password.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }
    if (regData.password !== regData.confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await register(regData);
    setIsSubmitting(false);

    if (res.success) {
      if (res.needsEmailConfirmation) {
        setSuccessMessage('Account created. Please check your email to confirm your address.');
      } else {
        setSuccessMessage('Account created successfully.');
        setTimeout(() => {
          if (onAuthSuccess) onAuthSuccess();
          onClose();
        }, 700);
      }
    } else {
      setLocalError(res.error || 'Registration failed. Please check the entered details.');
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setSuccessMessage('');

    if (!forgotEmail.trim()) {
      setLocalError('Please enter your registered email address.');
      return;
    }

    setIsSubmitting(true);
    const res = await resetPassword(forgotEmail);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMessage(res.message || 'Password reset link sent to your email.');
    } else {
      setLocalError(res.error || 'Failed to send password reset link.');
    }
  };

  const handleUpdatePasswordSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setSuccessMessage('');

    if (!newPassword || newPassword.length < 6) {
      setLocalError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await updatePassword(newPassword);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMessage(res.message || 'Password updated successfully.');
      setNewPassword('');
      setConfirmNewPassword('');
      setTimeout(() => {
        setMode('login');
      }, 1200);
    } else {
      setLocalError(res.error || 'Failed to update password.');
      if (res.expired) {
        setMode('forgot_password');
      }
    }
  };

  const handleAccountPasswordChange = async (e) => {
    e.preventDefault();
    setSecurityFeedback({ type: '', text: '' });

    if (user?.hasPassword !== false && !currAccountPass) {
      setSecurityFeedback({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (!newAccountPass || newAccountPass.length < 6) {
      setSecurityFeedback({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newAccountPass !== confirmAccountPass) {
      setSecurityFeedback({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setIsSubmitting(true);
    const res = await changeCustomerPassword(currAccountPass, newAccountPass);
    setIsSubmitting(false);

    if (res.success) {
      setSecurityFeedback({ type: 'success', text: res.message || 'Password updated successfully.' });
      setCurrAccountPass('');
      setNewAccountPass('');
      setConfirmAccountPass('');
    } else {
      setSecurityFeedback({ type: 'error', text: res.error || 'Failed to update password.' });
    }
  };

  const modalTitle = user
    ? 'My Account'
    : mode === 'forgot_password'
      ? 'Reset Password'
      : mode === 'update_password'
        ? 'Set New Password'
        : mode === 'login'
          ? 'Sign In'
          : 'Create New Account';

  const inputClass =
    'w-full px-3.5 py-2.5 bg-brand-card border border-brand-border rounded-lg text-sm font-sans text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-primary transition-colors [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#FFFDF8]';
  const compactInputClass =
    'w-full pl-9 pr-3 py-2 bg-brand-card border border-brand-border rounded-lg text-xs font-sans text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-primary transition-colors [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#FFFDF8]';
  const primaryButtonClass =
    'w-full py-2.5 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-sm font-sans font-semibold rounded-lg transition-colors shadow-button flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-brand-secondary/55 backdrop-blur-xs transition-opacity"
      />

      <div className="relative bg-brand-cream w-full max-w-[400px] max-h-[92dvh] overflow-y-auto rounded-2xl shadow-modal border border-brand-border z-10 my-4 animate-fadeIn">
        {/* Top-right Close */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-brand-muted hover:text-brand-secondary hover:bg-brand-surface transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-7 pt-8 pb-7 space-y-4">
          {/* Same readable sans font across website, balanced with store palette */}
          <h3 className="font-sans text-2xl font-bold text-brand-secondary tracking-tight text-center leading-tight">
            {modalTitle}
          </h3>

          {user ? (
            <div className="space-y-4 pt-1">
              {successMessage && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center gap-2 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="flex bg-brand-surface p-1 rounded-lg border border-brand-border">
                <button
                  type="button"
                  onClick={() => {
                    setAccountTab('profile');
                    setSecurityFeedback({ type: '', text: '' });
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    accountTab === 'profile'
                      ? 'bg-brand-card text-brand-secondary shadow-xs'
                      : 'text-brand-muted hover:text-brand-secondary'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('security')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    accountTab === 'security'
                      ? 'bg-brand-card text-brand-secondary shadow-xs'
                      : 'text-brand-muted hover:text-brand-secondary'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Security</span>
                </button>
              </div>

              {accountTab === 'profile' ? (
                <div className="bg-brand-card p-4 rounded-xl border border-brand-border space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-brand-border/70">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar user={user} size="md" fallbackClassName="bg-brand-primary text-brand-cream" />
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-brand-secondary truncate">
                          {user.fullName}
                        </h4>
                        <p className="text-xs text-brand-muted truncate">
                          {user.shopName || 'Customer'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileForm({
                          fullName: user.fullName || '',
                          shopName: user.shopName || '',
                          mobileNumber: user.mobileNumber || '',
                          deliveryAddress: user.deliveryAddress || '',
                        });
                        setProfileFeedback({ type: '', text: '' });
                        setIsEditingProfile((prev) => !prev);
                      }}
                      className="text-[11px] font-semibold text-brand-primary hover:bg-brand-surface bg-brand-cream px-2.5 py-1 rounded-md border border-brand-border flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isEditingProfile ? 'Cancel' : 'Edit'}</span>
                    </button>
                  </div>

                  {profileFeedback.text && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                        profileFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      {profileFeedback.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                      )}
                      <span>{profileFeedback.text}</span>
                    </div>
                  )}

                  {isEditingProfile ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setProfileFeedback({ type: '', text: '' });
                        if (!profileForm.fullName.trim()) {
                          setProfileFeedback({ type: 'error', text: 'Full name is required.' });
                          return;
                        }
                        setIsSubmitting(true);
                        const res = await updateProfile({
                          fullName: profileForm.fullName.trim(),
                          shopName: profileForm.shopName.trim(),
                          mobileNumber: profileForm.mobileNumber.trim(),
                          deliveryAddress: profileForm.deliveryAddress.trim(),
                        });
                        setIsSubmitting(false);
                        if (res?.success) {
                          setIsEditingProfile(false);
                          setProfileFeedback({ type: 'success', text: 'Profile updated.' });
                        } else {
                          setProfileFeedback({ type: 'error', text: res?.error || 'Could not update profile.' });
                        }
                      }}
                      className="space-y-2.5"
                    >
                      <div>
                        <label className="block text-[11px] font-semibold text-brand-secondary mb-1">Full Name *</label>
                        <input
                          type="text"
                          value={profileForm.fullName}
                          onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-secondary mb-1">Mobile Number</label>
                          <input
                            type="tel"
                            value={profileForm.mobileNumber}
                            onChange={(e) => setProfileForm({ ...profileForm, mobileNumber: e.target.value })}
                            placeholder="10-digit mobile"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-brand-secondary mb-1">Business Name</label>
                          <input
                            type="text"
                            value={profileForm.shopName}
                            onChange={(e) => setProfileForm({ ...profileForm, shopName: e.target.value })}
                            placeholder="Optional"
                            className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-brand-secondary mb-1">Address</label>
                        <textarea
                          rows={2}
                          value={profileForm.deliveryAddress}
                          onChange={(e) => setProfileForm({ ...profileForm, deliveryAddress: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary resize-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-2.5 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isSubmitting ? 'Saving...' : 'Save Profile Changes'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-brand-muted block text-[11px] font-medium">Email</span>
                        <span className="font-semibold text-brand-text truncate block">{user.email || 'None'}</span>
                      </div>
                      <div>
                        <span className="text-brand-muted block text-[11px] font-medium">Mobile</span>
                        <span className="font-semibold text-brand-text font-mono">{user.mobileNumber || 'Not provided'}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-brand-muted block text-[11px] font-medium">Address</span>
                        <span className="font-semibold text-brand-text">{user.deliveryAddress || 'Not provided'}</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleAccountPasswordChange} className="bg-brand-card p-4 rounded-xl border border-brand-border space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-brand-secondary">
                      {user.hasPassword !== false ? 'Change Password' : 'Set Account Password'}
                    </h4>
                    <p className="text-[11px] text-brand-muted">
                      {user.hasPassword !== false
                        ? 'Update the password for your store account.'
                        : 'Add a password so you can sign in with email as well as Google.'}
                    </p>
                  </div>

                  {securityFeedback.text && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs font-medium flex items-start gap-2 ${
                        securityFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      {securityFeedback.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                      )}
                      <span>{securityFeedback.text}</span>
                    </div>
                  )}

                  {user.hasPassword !== false && (
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                      <input
                        type={showAccountPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={currAccountPass}
                        onChange={(e) => setCurrAccountPass(e.target.value)}
                        placeholder="Current password"
                        className="w-full pl-9 pr-9 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccountPass(!showAccountPass)}
                        className="absolute right-2.5 top-2 text-brand-muted hover:text-brand-secondary cursor-pointer"
                        aria-label={showAccountPass ? 'Hide password' : 'Show password'}
                      >
                        {showAccountPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}

                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                    <input
                      type={showAccountPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newAccountPass}
                      onChange={(e) => setNewAccountPass(e.target.value)}
                      placeholder="New password (min 6 characters)"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                      required
                    />
                  </div>

                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                    <input
                      type={showAccountPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmAccountPass}
                      onChange={(e) => setConfirmAccountPass(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-brand-border rounded-lg text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {isSubmitting
                        ? 'Updating...'
                        : user.hasPassword !== false
                          ? 'Update Password'
                          : 'Save Account Password'}
                    </span>
                  </button>
                </form>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await logoutCustomer();
                    onClose();
                  }}
                  className="px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-brand-primary hover:bg-brand-primary-light text-brand-cream text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Error Notification */}
              {(localError || authError) && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium flex items-start gap-2 animate-fadeIn">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 mt-0.5" />
                  <span>{localError || authError}</span>
                </div>
              )}

              {/* Success Notification */}
              {successMessage && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-start gap-2 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* 1. SIGN IN FORM — Exact reference layout in Super Mashala font & palette */}
              {mode === 'login' && (
                <div className="space-y-3.5">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isGoogleLoading}
                    className="w-full py-2.5 px-4 bg-white hover:bg-brand-card text-brand-text text-sm font-medium rounded-lg border border-brand-border flex items-center justify-center gap-2.5 transition-colors shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-brand-primary" />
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
                    <div className="flex-1 border-t border-brand-border" />
                    <span className="text-xs font-medium text-brand-muted">or</span>
                    <div className="flex-1 border-t border-brand-border" />
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-3">
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Email address"
                      autoComplete="email"
                      className={inputClass}
                      required
                    />

                    <div className="relative">
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete="current-password"
                        className={`${inputClass} pr-10`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-secondary cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot_password');
                          setForgotEmail(loginEmail || '');
                          setLocalError('');
                          setSuccessMessage('');
                        }}
                        className="text-xs font-medium text-brand-primary underline hover:text-brand-primary-dark cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={primaryButtonClass}
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
                    </button>
                  </form>

                  <div className="text-center pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setLocalError('');
                        setSuccessMessage('');
                      }}
                      className="text-xs font-semibold text-brand-primary underline hover:text-brand-primary-dark cursor-pointer"
                    >
                      Create New Account
                    </button>
                  </div>
                </div>
              )}

              {/* 2. REGISTRATION FORM */}
              {mode === 'register' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isGoogleLoading}
                    className="w-full py-2.5 px-4 bg-white hover:bg-brand-card text-brand-text text-sm font-medium rounded-lg border border-brand-border flex items-center justify-center gap-2.5 transition-colors shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {isGoogleLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-brand-primary" />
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
                    <div className="flex-1 border-t border-brand-border" />
                    <span className="text-xs font-medium text-brand-muted">or</span>
                    <div className="flex-1 border-t border-brand-border" />
                  </div>

                  <form onSubmit={handleRegisterSubmit} className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-0.5">
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={regData.fullName}
                        onChange={(e) => setRegData({ ...regData, fullName: e.target.value })}
                        placeholder="Full Name *"
                        className={compactInputClass}
                        required
                      />
                    </div>

                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                      <input
                        type="email"
                        value={regData.email}
                        onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                        placeholder="Email address *"
                        className={compactInputClass}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                        <input
                          type="tel"
                          value={regData.mobileNumber}
                          onChange={(e) => setRegData({ ...regData, mobileNumber: e.target.value })}
                          placeholder="Mobile Number"
                          maxLength={10}
                          className={compactInputClass}
                        />
                      </div>

                      <div className="relative">
                        <Building2 className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={regData.shopName}
                          onChange={(e) => setRegData({ ...regData, shopName: e.target.value })}
                          placeholder="Business Name (optional)"
                          className={compactInputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          value={regData.password}
                          onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                          placeholder="Password *"
                          className={`${compactInputClass} pr-8`}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword(!showRegPassword)}
                          className="absolute right-2.5 top-2 text-brand-muted hover:text-brand-secondary"
                        >
                          {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                        <input
                          type={showRegConfirmPassword ? 'text' : 'password'}
                          value={regData.confirmPassword}
                          onChange={(e) => setRegData({ ...regData, confirmPassword: e.target.value })}
                          placeholder="Confirm Password *"
                          className={`${compactInputClass} pr-8`}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                          className="absolute right-2.5 top-2 text-brand-muted hover:text-brand-secondary"
                        >
                          {showRegConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                      <textarea
                        value={regData.deliveryAddress}
                        onChange={(e) => setRegData({ ...regData, deliveryAddress: e.target.value })}
                        rows={2}
                        placeholder="Delivery Address"
                        className="w-full pl-9 pr-3 py-2 bg-brand-card border border-brand-border rounded-lg text-xs text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-primary resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={primaryButtonClass}
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
                    </button>
                  </form>

                  <div className="text-center pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setLocalError('');
                        setSuccessMessage('');
                      }}
                      className="text-xs font-semibold text-brand-primary underline hover:text-brand-primary-dark cursor-pointer"
                    >
                      Already have an account? Sign in
                    </button>
                  </div>
                </div>
              )}

              {/* 3. FORGOT PASSWORD FLOW */}
              {mode === 'forgot_password' && (
                <form onSubmit={handleForgotPasswordSubmit} className="space-y-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setLocalError('');
                      setSuccessMessage('');
                      if (setAuthError) setAuthError(null);
                      if (setIsInvalidResetLink) setIsInvalidResetLink(false);
                    }}
                    className="flex items-center gap-1.5 text-xs font-semibold text-brand-primary underline hover:text-brand-primary-dark cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>

                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Registered email address"
                    className={inputClass}
                    required
                  />

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={primaryButtonClass}
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isSubmitting ? 'Sending...' : 'Send Password Reset Link'}</span>
                  </button>
                </form>
              )}

              {/* 4. UPDATE PASSWORD */}
              {mode === 'update_password' && (
                <form onSubmit={handleUpdatePasswordSubmit} className="space-y-3">
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 characters)"
                      className={`${inputClass} pr-10`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-secondary"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className={inputClass}
                    required
                  />

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={primaryButtonClass}
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isSubmitting ? 'Updating...' : 'Update Password'}</span>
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
