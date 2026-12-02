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
  ShieldCheck,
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
    ? 'Account'
    : mode === 'forgot_password'
      ? 'Reset Password'
      : mode === 'update_password'
        ? 'Set New Password'
        : mode === 'login'
          ? 'Sign In'
          : 'Create Account';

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

        {/* User is already logged in: Clean Account & Security Tabs */}
        {user ? (
          <div className="p-6 bg-white space-y-5">
            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => {
                  setAccountTab('profile');
                  setSecurityFeedback({ type: '', text: '' });
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  accountTab === 'profile'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>My Account</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountTab('security')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  accountTab === 'security'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Security</span>
              </button>
            </div>

            {accountTab === 'profile' ? (
              <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <UserAvatar user={user} size="md" fallbackClassName="bg-gray-900 text-white" />
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">
                        {user.fullName}
                      </h4>
                      <p className="text-xs text-gray-500">
                        {user.shopName || 'Customer'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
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
                      className="text-[11px] font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2.5 py-1 rounded-full border border-gray-200 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isEditingProfile ? 'Cancel' : 'Edit'}</span>
                    </button>
                  </div>
                </div>

                {profileFeedback.text && (
                  <div
                    className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                      profileFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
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
                    className="space-y-3"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        value={profileForm.fullName}
                        onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">Mobile Number</label>
                        <input
                          type="tel"
                          value={profileForm.mobileNumber}
                          onChange={(e) => setProfileForm({ ...profileForm, mobileNumber: e.target.value })}
                          placeholder="10-digit mobile"
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">Business Name</label>
                        <input
                          type="text"
                          value={profileForm.shopName}
                          onChange={(e) => setProfileForm({ ...profileForm, shopName: e.target.value })}
                          placeholder="Optional"
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 mb-1">Address</label>
                      <textarea
                        rows={2}
                        value={profileForm.deliveryAddress}
                        onChange={(e) => setProfileForm({ ...profileForm, deliveryAddress: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900 resize-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isSubmitting ? 'Saving...' : 'Save Profile Changes'}</span>
                    </button>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-gray-500 block text-[11px]">Email</span>
                      <span className="font-medium text-gray-900 truncate block">{user.email || 'None'}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 block text-[11px]">Mobile</span>
                      <span className="font-medium text-gray-900 font-mono">{user.mobileNumber || 'Not provided'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-gray-500 block text-[11px]">Address</span>
                      <span className="font-medium text-gray-900">
                        {user.deliveryAddress || 'Not provided'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleAccountPasswordChange} className="bg-white p-4 rounded-xl border border-gray-200 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">
                      {user.hasPassword !== false ? 'Change Password' : 'Set Account Password'}
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      {user.hasPassword !== false
                        ? 'Update the password for your store account.'
                        : 'Add a password so you can sign in with email as well as Google.'}
                    </p>
                  </div>
                </div>

                {securityFeedback.text && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                      securityFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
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
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Current Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                      <input
                        type={showAccountPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={currAccountPass}
                        onChange={(e) => setCurrAccountPass(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full pl-9 pr-9 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccountPass(!showAccountPass)}
                        className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                        aria-label={showAccountPass ? 'Hide password' : 'Show password'}
                      >
                        {showAccountPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    New Password (min 6 characters) *
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                    <input
                      type={showAccountPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newAccountPass}
                      onChange={(e) => setNewAccountPass(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full pl-9 pr-9 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                    <input
                      type={showAccountPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmAccountPass}
                      onChange={(e) => setConfirmAccountPass(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                onClick={async () => {
                  await logoutCustomer();
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
              <button
                onClick={onClose}
                className="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 bg-white space-y-4">
            {/* Google Sign-In Button */}
            {(mode === 'login' || mode === 'register') && (
              <div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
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

                <div className="flex items-center gap-3 mt-4">
                  <div className="flex-1 border-t border-gray-200" />
                  <span className="text-[11px] font-medium text-gray-400 uppercase">
                    or
                  </span>
                  <div className="flex-1 border-t border-gray-200" />
                </div>
              </div>
            )}

            {/* Mode Switcher Tabs */}
            {(mode === 'login' || mode === 'register') && (
              <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setLocalError(''); setSuccessMessage(''); }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setLocalError(''); setSuccessMessage(''); }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Back to Login button for Forgot Password mode */}
            {mode === 'forgot_password' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalError('');
                  setSuccessMessage('');
                  if (setAuthError) setAuthError(null);
                  if (setIsInvalidResetLink) setIsInvalidResetLink(false);
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Login</span>
              </button>
            )}

            {/* Error Notification */}
            {(localError || authError) && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                <span>{localError || authError}</span>
              </div>
            )}

            {/* Success Notification */}
            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* 1. LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900 transition-colors"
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
                        setMode('forgot_password');
                        setForgotEmail(loginEmail || '');
                        setLocalError('');
                        setSuccessMessage('');
                      }}
                      className="text-xs text-gray-600 hover:text-gray-900 font-semibold hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-10 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900 transition-colors"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-700 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </form>
            )}

            {/* 2. REGISTRATION FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={regData.fullName}
                      onChange={(e) => setRegData({ ...regData, fullName: e.target.value })}
                      placeholder="Enter your full name"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={regData.email}
                      onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                      placeholder="name@example.com"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        value={regData.mobileNumber}
                        onChange={(e) => setRegData({ ...regData, mobileNumber: e.target.value })}
                        placeholder="10-digit mobile"
                        maxLength={10}
                        className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Business Name
                    </label>
                    <div className="relative">
                      <Building2 className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={regData.shopName}
                        onChange={(e) => setRegData({ ...regData, shopName: e.target.value })}
                        placeholder="Optional"
                        className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Password (min 6 chars) *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        value={regData.password}
                        onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                        placeholder="Password"
                        className="w-full pl-9 pr-8 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-700"
                      >
                        {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Confirm Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                      <input
                        type={showRegConfirmPassword ? 'text' : 'password'}
                        value={regData.confirmPassword}
                        onChange={(e) => setRegData({ ...regData, confirmPassword: e.target.value })}
                        placeholder="Confirm password"
                        className="w-full pl-9 pr-8 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                        className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-700"
                      >
                        {showRegConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Address
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
                    <textarea
                      value={regData.deliveryAddress}
                      onChange={(e) => setRegData({ ...regData, deliveryAddress: e.target.value })}
                      rows={2}
                      placeholder="Street, Locality, Pincode"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900 resize-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
                </button>
              </form>
            )}

            {/* 3. FORGOT PASSWORD FLOW */}
            {mode === 'forgot_password' && (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Registered Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Sending...' : 'Send Password Reset Link'}</span>
                </button>
              </form>
            )}

            {/* 4. UPDATE PASSWORD */}
            {mode === 'update_password' && (
              <form onSubmit={handleUpdatePasswordSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    New Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password (min 6 characters)"
                      className="w-full pl-9 pr-10 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-700"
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
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-900"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
