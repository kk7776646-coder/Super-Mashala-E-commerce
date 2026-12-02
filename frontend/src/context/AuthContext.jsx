import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../config/supabase';
import { API_BASE } from '../config/api';

const AuthContext = createContext(null);

function parseInitialUrlAuthState() {
  if (typeof window === 'undefined') {
    return { errorMsg: null, invalidReset: false };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
  const hashParams = new URLSearchParams(rawHash);

  const oauthErr = searchParams.get('error') || hashParams.get('error');
  const errCode = searchParams.get('error_code') || hashParams.get('error_code') || '';
  const oauthDesc = searchParams.get('error_description') || hashParams.get('error_description');

  if (!oauthErr && !errCode) {
    return { errorMsg: null, invalidReset: false };
  }

  const cleanDesc = oauthDesc ? decodeURIComponent(oauthDesc.replace(/\+/g, ' ')) : '';
  const looksLikeExpiredReset =
    errCode === 'otp_expired' ||
    /expired|invalid.*link|token.*invalid|recovery/i.test(cleanDesc) ||
    rawHash.includes('recovery');

  if (looksLikeExpiredReset) {
    return {
      errorMsg: 'This password reset link is invalid or has expired. Please request a new reset link.',
      invalidReset: true,
    };
  }

  return {
    errorMsg:
      oauthErr === 'access_denied'
        ? 'Google sign-in was cancelled. Please try again or log in with email.'
        : cleanDesc || `Authentication failed (${oauthErr}). Please try again.`,
    invalidReset: false,
  };
}

export const AuthProvider = ({ children }) => {
  const [initialUrlState] = useState(() => parseInitialUrlAuthState());
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sm_customer_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sm_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [authError, setAuthError] = useState(initialUrlState.errorMsg);
  const [isInvalidResetLink, setIsInvalidResetLink] = useState(initialUrlState.invalidReset);
  const [adminAuthError, setAdminAuthError] = useState(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Extract verified HTTP/HTTPS profile photo URL across Supabase user metadata & identities
  const extractSafeAvatarUrl = useCallback((sbUser) => {
    if (!sbUser) return '';
    const meta = sbUser.user_metadata || {};
    const identityUrls = Array.isArray(sbUser.identities)
      ? sbUser.identities.flatMap((idn) => [
          idn?.identity_data?.avatar_url,
          idn?.identity_data?.picture,
          idn?.identity_data?.photoURL,
        ])
      : [];
    const candidates = [
      meta.avatar_url,
      meta.picture,
      meta.photoURL,
      meta.profile_image,
      ...identityUrls,
    ];
    for (const candidate of candidates) {
      if (typeof candidate !== 'string') continue;
      const trimmed = candidate.trim();
      if (!trimmed) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return trimmed;
        }
      } catch {
        // Ignore invalid URL strings
      }
    }
    return '';
  }, []);

  // Map Supabase User to storefront customer profile
  const buildCustomerProfile = useCallback((sbUser) => {
    if (!sbUser) return null;
    const meta = sbUser.user_metadata || {};
    const appMeta = sbUser.app_metadata || {};
    const identities = sbUser.identities || [];
    const providers = Array.isArray(appMeta.providers) && appMeta.providers.length > 0
      ? appMeta.providers
      : identities.map((i) => i.provider).filter(Boolean);
    const hasPassword = providers.includes('email');

    const fullName = meta.full_name || meta.name || sbUser.email?.split('@')[0] || 'Retail Partner';
    const shopName = meta.shop_name || `${fullName.split(' ')[0]} Kirana`;

    return {
      id: sbUser.id,
      email: sbUser.email || '',
      fullName,
      shopName,
      mobileNumber: meta.phone || meta.mobile_number || sbUser.phone || '',
      deliveryAddress: meta.delivery_address || 'Ulhasnagar-05, Thane, Mumbai, Pin Code 421005',
      city: meta.city || 'Thane, Mumbai',
      areaLocality: meta.area_locality || 'Ulhasnagar-05',
      role: 'customer',
      providers,
      hasPassword,
      avatarUrl: extractSafeAvatarUrl(sbUser),
      createdAt: sbUser.created_at || new Date().toISOString(),
    };
  }, [extractSafeAvatarUrl]);

  // Sync authenticated Supabase customer profile to backend & Supabase profiles table
  const syncProfileToBackend = useCallback(async (accessToken, profileData) => {
    if (!accessToken || !profileData) return;
    try {
      await fetch(`${API_BASE}/api/auth/sync-profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          fullName: profileData.fullName,
          shopName: profileData.shopName,
          mobileNumber: profileData.mobileNumber,
          deliveryAddress: profileData.deliveryAddress,
          city: profileData.city,
          areaLocality: profileData.areaLocality,
          avatarUrl: profileData.avatarUrl,
        }),
      });
    } catch {
      // Non-fatal if backend is temporarily waking up
    }
  }, []);

  // Hydrate customer profile from persisted backend / Supabase public.profiles without overwriting Google avatar
  const hydratePersistedCustomerProfile = useCallback(async (accessToken) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/profile`, {
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.profile) {
        const p = data.profile;
        setUser((prev) =>
          prev
            ? {
                ...prev,
                fullName: p.fullName || prev.fullName,
                shopName: p.shopName || prev.shopName,
                mobileNumber: p.mobileNumber || prev.mobileNumber,
                deliveryAddress: p.deliveryAddress || prev.deliveryAddress,
                city: p.city || prev.city,
                areaLocality: p.areaLocality || prev.areaLocality,
                avatarUrl: prev.avatarUrl || p.avatarUrl || '',
                role: 'customer',
              }
            : prev
        );
      }
    } catch {
      // Non-fatal
    }
  }, []);

  // Sync Supabase customer Auth state on load & on changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
      const hashParams = new URLSearchParams(hashStr);
      if (searchParams.get('error') || hashParams.get('error')) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    supabase.auth.getSession().then(({ data: { session: initSession }, error }) => {
      if (error) {
        console.warn('Supabase initial session error:', error.message);
      }
      if (initSession?.user) {
        setSession(initSession);
        const profile = buildCustomerProfile(initSession.user);
        setUser(profile);
        syncProfileToBackend(initSession.access_token, profile);
        hydratePersistedCustomerProfile(initSession.access_token);
      }
      setAuthLoading(false);
    }).catch((err) => {
      console.warn('Session error:', err);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }

      if (currentSession?.user) {
        setSession(currentSession);
        const profile = buildCustomerProfile(currentSession.user);
        setUser(profile);
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          syncProfileToBackend(currentSession.access_token, profile);
          hydratePersistedCustomerProfile(currentSession.access_token);
        }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        localStorage.removeItem('sm_customer_user');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [buildCustomerProfile, syncProfileToBackend, hydratePersistedCustomerProfile]);

  // Persist customer user cache in localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('sm_customer_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('sm_customer_user');
    }
  }, [user]);

  // Persist admin session cache in localStorage
  useEffect(() => {
    if (adminUser) {
      localStorage.setItem('sm_admin_user', JSON.stringify(adminUser));
    } else {
      localStorage.removeItem('sm_admin_user');
    }
  }, [adminUser]);

  // 1. Customer Email & Password Login
  const login = async (email, password) => {
    setAuthError(null);
    setIsInvalidResetLink(false);
    const cleanEmail = (email || '').trim();
    const cleanPass = (password || '').trim();

    if (!cleanEmail) {
      setAuthError('Please enter your email address.');
      return { success: false, error: 'Please enter your email address.' };
    }
    if (!cleanPass) {
      setAuthError('Please enter your password.');
      return { success: false, error: 'Please enter your password.' };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass,
      });

      if (error) {
        setAuthError(error.message);
        return { success: false, error: error.message };
      }

      if (data?.session) {
        setSession(data.session);
        const profile = buildCustomerProfile(data.session.user);
        setUser(profile);
      }

      return { success: true };
    } catch (err) {
      const msg = err.message || 'Login failed. Please check your credentials.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // 2. Customer Google OAuth Sign-In
  const loginWithGoogle = async () => {
    setAuthError(null);
    setIsInvalidResetLink(false);
    sessionStorage.removeItem('sm_pending_admin_oauth');
    try {
      const redirectOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectOrigin,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        setAuthError(error.message);
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (err) {
      const msg = err.message || 'Google sign-in encountered an error.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // 3. Customer Email & Password Registration
  const register = async (formData) => {
    setAuthError(null);
    const cleanEmail = (formData.email || '').trim();
    const cleanPass = (formData.password || '').trim();
    const cleanName = (formData.fullName || '').trim();
    const cleanShop = (formData.shopName || '').trim();
    const cleanPhone = (formData.mobileNumber || '').trim();
    const cleanAddress = (formData.deliveryAddress || '').trim();

    if (!cleanEmail || !cleanPass) {
      setAuthError('Please enter a valid email and password.');
      return { success: false, error: 'Please enter a valid email and password.' };
    }

    if (cleanPass.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }

    try {
      const redirectOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPass,
        options: {
          emailRedirectTo: redirectOrigin,
          data: {
            full_name: cleanName,
            name: cleanName,
            shop_name: cleanShop,
            phone: cleanPhone,
            mobile_number: cleanPhone,
            delivery_address: cleanAddress,
            city: formData.city || 'Thane, Mumbai',
            area_locality: formData.areaLocality || 'Ulhasnagar-05',
          },
        },
      });

      if (error) {
        setAuthError(error.message);
        return { success: false, error: error.message };
      }

      if (data?.session) {
        setSession(data.session);
        const profile = buildCustomerProfile(data.session.user);
        setUser(profile);
      }

      return {
        success: true,
        needsEmailConfirmation: !data?.session && !!data?.user,
        user: data?.user,
      };
    } catch (err) {
      const msg = err.message || 'Registration failed.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // 4. Customer Forgot Password (Email Link via Supabase)
  const resetPassword = async (email) => {
    setAuthError(null);
    const cleanEmail = (email || '').trim();
    if (!cleanEmail) {
      setAuthError('Please enter your registered email address.');
      return { success: false, error: 'Please enter your registered email address.' };
    }

    try {
      const redirectOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const { data, error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${redirectOrigin}/#recovery`,
      });

      if (error) {
        setAuthError(error.message);
        return { success: false, error: error.message };
      }

      setIsInvalidResetLink(false);
      return {
        success: true,
        message: 'Password reset link sent to your email. Please check your inbox.',
        data,
      };
    } catch (err) {
      const msg = err.message || 'Password reset request failed.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // 5. Complete Password Reset (after Supabase email recovery link clicked)
  const updatePassword = async (newPassword) => {
    setAuthError(null);
    if (!newPassword || newPassword.length < 6) {
      setAuthError('New password must be at least 6 characters long.');
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    try {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession?.access_token) {
        const expiredMsg = 'Your password reset link is invalid or has expired. Please request a new reset link.';
        setAuthError(expiredMsg);
        setIsInvalidResetLink(true);
        setIsPasswordRecovery(false);
        return { success: false, expired: true, error: expiredMsg };
      }

      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setAuthError(error.message);
        return { success: false, error: error.message };
      }

      if (data?.user) {
        const refreshed = buildCustomerProfile(data.user);
        setUser(refreshed);
      }
      if (typeof window !== 'undefined' && window.location.hash.includes('recovery')) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      setIsPasswordRecovery(false);
      setIsInvalidResetLink(false);
      return { success: true, message: 'Password updated successfully!' };
    } catch (err) {
      const msg = err.message || 'Failed to update password.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // 6. Authenticated Customer Change Password (My Account / Security)
  const changeCustomerPassword = async (currentPassword, newPassword) => {
    const cleanCurr = (currentPassword || '').trim();
    const cleanNew = (newPassword || '').trim();

    if (!cleanNew || cleanNew.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    try {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      const token = activeSession?.access_token || session?.access_token;
      if (!token) {
        return { success: false, error: 'Please sign in again to update your password.' };
      }

      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: cleanCurr,
          newPassword: cleanNew,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.detail || 'Failed to update password.' };
      }

      if (data.accessToken && data.refreshToken) {
        const { data: sessData } = await supabase.auth.setSession({
          access_token: data.accessToken,
          refresh_token: data.refreshToken,
        });
        if (sessData?.session) {
          setSession(sessData.session);
          setUser(buildCustomerProfile(sessData.session.user));
        }
      } else {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          setUser(buildCustomerProfile(userData.user));
        }
      }

      return { success: true, message: data.message || 'Password updated successfully.' };
    } catch {
      return { success: false, error: 'Unable to reach server. Please try again.' };
    }
  };

  // 7. Customer Logout
  const logoutCustomer = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.warn('Sign out warning:', err);
    }
    setUser(null);
    setSession(null);
    setIsPasswordRecovery(false);
    localStorage.removeItem('sm_customer_user');
    sessionStorage.removeItem('pending_checkout');
  };

  // 8. Update Customer Profile Metadata & Supabase profiles row
  const updateProfile = async (updatedData) => {
    let mergedProfile = null;
    setUser((prev) => {
      if (!prev) return null;
      mergedProfile = { ...prev, ...updatedData, role: 'customer' };
      return mergedProfile;
    });
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: {
          full_name: updatedData.fullName,
          shop_name: updatedData.shopName,
          phone: updatedData.mobileNumber,
          mobile_number: updatedData.mobileNumber,
          delivery_address: updatedData.deliveryAddress,
          city: updatedData.city,
          area_locality: updatedData.areaLocality,
        },
      });
      if (error) {
        return { success: false, error: error.message };
      }
      if (data?.user) {
        const refreshed = buildCustomerProfile(data.user);
        setUser(refreshed);
        mergedProfile = refreshed;
      }
      const { data: sessData } = await supabase.auth.getSession();
      const activeToken = sessData?.session?.access_token || session?.access_token;
      if (activeToken && mergedProfile) {
        await syncProfileToBackend(activeToken, mergedProfile);
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err?.message || 'Unable to update profile.' };
    }
  };

  // 9. Admin Email OTP Authentication (Passwordless & strictly isolated from Customer session)
  const sendAdminOtp = async (email) => {
    setAdminAuthError(null);
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      const msg = 'Please enter your registered administrator email address.';
      setAdminAuthError(msg);
      return { success: false, error: msg };
    }

    try {
      const response = await fetch(`${API_BASE}/api/admin/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        return {
          success: true,
          message: data.message,
          cooldownSeconds: data.cooldownSeconds || 60,
          expiresInSeconds: data.expiresInSeconds || 300,
        };
      }
      const errorMsg = data.detail || 'Unable to send verification code. Please try again.';
      setAdminAuthError(errorMsg);
      return { success: false, error: errorMsg };
    } catch {
      const msg = 'Verification service is currently unavailable. Please try again.';
      setAdminAuthError(msg);
      return { success: false, error: msg };
    }
  };

  const verifyAdminOtp = async (email, otp) => {
    setAdminAuthError(null);
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').replace(/\D/g, '').slice(0, 6);
    if (!cleanEmail || cleanOtp.length !== 6) {
      const msg = 'Please enter the 6-digit verification code sent to your email.';
      setAdminAuthError(msg);
      return { success: false, error: msg };
    }

    try {
      const response = await fetch(`${API_BASE}/api/admin/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, token: cleanOtp }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setAdminUser({
          id: data.admin.id,
          authUserId: data.admin.authUserId,
          email: data.admin.email,
          name: data.admin.name || 'Shop Administrator',
          role: 'admin',
          isActive: data.admin.isActive !== false,
          sessionToken: data.sessionToken,
          refreshToken: data.refreshToken || '',
          expiresAt: data.expiresAt || null,
          authenticatedAt: new Date().toISOString(),
        });
        return { success: true };
      }

      const errorMsg = data.detail || 'Access Denied: Invalid or unauthorized verification code.';
      setAdminAuthError(errorMsg);
      return { success: false, error: errorMsg };
    } catch {
      const msg = 'Verification service is currently unavailable. Please try again.';
      setAdminAuthError(msg);
      return { success: false, error: msg };
    }
  };

  const refreshAdminSession = useCallback(async (refreshTok) => {
    if (!refreshTok) return false;
    try {
      const res = await fetch(`${API_BASE}/api/admin/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refreshTok }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.admin) {
          setAdminUser((prev) =>
            prev
              ? {
                  ...prev,
                  id: data.admin.id || prev.id,
                  authUserId: data.admin.authUserId || prev.authUserId,
                  email: data.admin.email || prev.email,
                  name: data.admin.name || prev.name,
                  isActive: true,
                  sessionToken: data.sessionToken,
                  refreshToken: data.refreshToken || refreshTok,
                  expiresAt: data.expiresAt || prev.expiresAt,
                }
              : prev
          );
          return true;
        }
      }
      if (res.status === 401 || res.status === 403) {
        setAdminUser(null);
      }
    } catch {
      // non-fatal on transient network error
    }
    return false;
  }, []);

  // 10. Fetch live Admin session authorization against public.admin (with refresh on expiry)
  const adminToken = adminUser?.sessionToken || '';
  const adminRefreshTok = adminUser?.refreshToken || '';
  const fetchAdminSessionInfo = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/auth/session`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.admin) {
          setAdminUser((prev) =>
            prev
              ? {
                  ...prev,
                  id: data.admin.id || prev.id,
                  authUserId: data.admin.authUserId || prev.authUserId,
                  email: data.admin.email || prev.email,
                  name: data.admin.name || prev.name,
                  isActive: true,
                }
              : prev
          );
        }
      } else if (res.status === 401) {
        const refreshed = await refreshAdminSession(adminRefreshTok);
        if (!refreshed) {
          setAdminUser(null);
        }
      } else if (res.status === 403) {
        setAdminUser(null);
      }
    } catch {
      // non-fatal
    }
  }, [adminToken, adminRefreshTok, refreshAdminSession]);

  // Verify admin session on load if stored locally
  useEffect(() => {
    if (adminToken) {
      fetchAdminSessionInfo();
    }
  }, [adminToken, fetchAdminSessionInfo]);

  const logoutAdmin = async () => {
    const tokenToRevoke = adminUser?.sessionToken || '';
    setAdminUser(null);
    setAdminAuthError(null);
    localStorage.removeItem('sm_admin_user');
    if (tokenToRevoke) {
      try {
        await fetch(`${API_BASE}/api/admin/auth/logout`, {
          method: 'POST',
          headers: { 'X-Admin-Token': tokenToRevoke },
        });
      } catch {
        // non-fatal
      }
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      accessToken: session?.access_token || '',
      authLoading,
      adminUser,
      isAdmin: !!adminUser,
      authError,
      setAuthError,
      isInvalidResetLink,
      setIsInvalidResetLink,
      adminAuthError,
      setAdminAuthError,
      isPasswordRecovery,
      login,
      loginWithGoogle,
      sendAdminOtp,
      verifyAdminOtp,
      refreshAdminSession,
      register,
      resetPassword,
      updatePassword,
      changeCustomerPassword,
      logoutCustomer,
      logoutAdmin,
      fetchAdminSessionInfo,
      updateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
