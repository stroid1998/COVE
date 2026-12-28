import { CapacityApi } from '../services/api';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Linking
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES } from '../constants/theme';

export const AuthScreen: React.FC = () => {
  const {
    user,
    themeMode,
    loginUser,
    registerUser,
    requestPasswordReset,
    resetPasswordWithToken,
    setActiveScreen
  } = useCapacityStore();
  const colors = THEME_PALETTES[themeMode];

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'verify_otp'>('signin');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [password, setPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [name, setName] = useState<string>(user?.name || '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showResendVerification, setShowResendVerification] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!email && user?.email) {
      setEmail(user.email);
    }
    if (!name && user?.name) {
      setName(user.name);
    }
  }, [user]);

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'forgot') {
        const res = await requestPasswordReset(trimmedEmail);
        setIsSubmitting(false);
        if (res.success) {
          setInfoMessage('A 6-digit verification code has been dispatched to your email.');
          setMode('verify_otp');
        } else {
          setErrorMessage(res.message || 'Failed to request password reset code.');
        }
        return;
      }

      if (mode === 'verify_otp') {
        const trimmedCode = otpCode.trim();
        if (trimmedCode.length !== 6) {
          setIsSubmitting(false);
          setErrorMessage('Please enter the 6-digit code received in your inbox.');
          return;
        }
        if (newPassword.length < 8) {
          setIsSubmitting(false);
          setErrorMessage('Your new password must be at least 8 characters.');
          return;
        }

        const res = await resetPasswordWithToken(trimmedEmail, trimmedCode, newPassword);
        setIsSubmitting(false);
        if (res.success) {
          setInfoMessage('Password reset successfully! Please sign in with your new password.');
          setMode('signin');
          setPassword('');
          setNewPassword('');
          setOtpCode('');
        } else {
          setErrorMessage(res.message || 'Invalid or expired verification code.');
        }
        return;
      }

      if (mode === 'signup') {
        if (password.length < 8) {
          setIsSubmitting(false);
          setErrorMessage('Password must be at least 8 characters for account security.');
          return;
        }
        const res = await registerUser(trimmedEmail, password, name.trim() || undefined);
        if (res.success) {
          setShowResendVerification(true);
          setInfoMessage('Check your inbox for the verification link.');
        }
        setIsSubmitting(false);
        if (res && !res.success) {
          setErrorMessage(res.error || 'Authentication failed. Please check your credentials or network connection.');
        }
      } else {
        if (!password) {
          setIsSubmitting(false);
          setErrorMessage('Please enter your password.');
          return;
        }
        const res = await loginUser(trimmedEmail, password);
        setIsSubmitting(false);
        if (res && !res.success) {
          const errMsg = res.error || 'Incorrect email or password. Please verify your credentials and try again.';
          setErrorMessage(errMsg);
          if (errMsg.toLowerCase().includes('verify')) setShowResendVerification(true);
        }
      }
    } catch (e: any) {
      setIsSubmitting(false);
      setErrorMessage(e?.message || 'Unable to connect to the authentication server. Please check your connection and try again.');
    }
  };

  const handleContinueAsGuest = () => {
    setActiveScreen('home');
  };

  const openLegalUrl = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const getSubtitle = () => {
    if (mode === 'forgot') return 'Reset your password securely';
    if (mode === 'verify_otp') return 'Enter the 6-digit code sent to your inbox';
    if (mode === 'signup') return 'Create an account to synchronize your private schedule across devices';
    return 'Sign in to access your synchronized schedule';
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Brand Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>🌿</Text>
          <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>Cove</Text>
          <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
            {getSubtitle()}
          </Text>
        </View>

        {/* Auth Box */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {infoMessage && (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{infoMessage}</Text>
            </View>
          )}

          {showResendVerification && (
            <TouchableOpacity
              style={{ marginBottom: 12, alignSelf: 'center' }}
              onPress={async () => {
                const trimmed = email.trim();
                if (!trimmed) return;
                await CapacityApi.resendVerification(trimmed);
                setInfoMessage('If an unverified account exists, a new verification link has been sent.');
              }}
            >
              <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' }}>
                Resend verification email
              </Text>
            </TouchableOpacity>
          )}

          {mode === 'signup' && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Your Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
                placeholder="What should we call you?"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoCorrect={false}
              />
              <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                Used to personalize your daily energy greeting.
              </Text>
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Email Address</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: mode === 'verify_otp' ? colors.surface : colors.background,
                  color: colors.textPrimary,
                  borderColor: colors.border
                }
              ]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={mode !== 'verify_otp'}
              value={email}
              onChangeText={setEmail}
            />
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {mode === 'forgot'
                ? 'We will send a 6-digit recovery code to this email.'
                : 'Your email is encrypted and never shared or sold.'}
            </Text>
          </View>

          {mode === 'verify_otp' && (
            <>
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>6-Digit Verification Code</Text>
                <TextInput
                  style={[
                    styles.input,
                    styles.otpInput,
                    { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }
                  ]}
                  placeholder="123456"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otpCode}
                  onChangeText={setOtpCode}
                />
                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  Check your spam folder if the code doesn't arrive within 2 minutes.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>New Password</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
                  placeholder="At least 8 characters"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  Must contain a minimum of 8 characters for security.
                </Text>
              </View>
            </>
          )}

          {(mode === 'signin' || mode === 'signup') && (
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>Password</Text>
                {mode === 'signin' && (
                  <TouchableOpacity
                    onPress={() => {
                      setMode('forgot');
                      setErrorMessage(null);
                      setInfoMessage(null);
                    }}
                  >
                    <Text style={[styles.forgotText, { color: colors.accent }]}>
                      Forgot password?
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                {mode === 'signup'
                  ? 'Must be at least 8 characters long.'
                  : 'Enter your password to decrypt your cloud backup.'}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.accent, opacity: isSubmitting ? 0.7 : 1 }]}
            onPress={handleSubmit}
            disabled={isSubmitting}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <View style={styles.loadingBtnRow}>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.loadingBtnText}>
                  {mode === 'forgot'
                    ? 'Sending Code...'
                    : mode === 'verify_otp'
                    ? 'Updating Password...'
                    : mode === 'signup'
                    ? 'Creating Account...'
                    : 'Signing In...'}
                </Text>
              </View>
            ) : (
              <Text style={styles.submitBtnText}>
                {mode === 'forgot'
                  ? 'Send Verification Code'
                  : mode === 'verify_otp'
                  ? 'Reset Password'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Sign In to Cove'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Legal Copy & Disclaimers */}
          <View style={styles.legalDisclaimerBox}>
            <Text style={[styles.legalDisclaimerText, { color: colors.textSecondary }]}>
              By continuing, you agree to Cove's{' '}
              <Text
                style={[styles.legalLink, { color: colors.accent }]}
                onPress={() => openLegalUrl('https://cove.app/terms')}
              >
                Terms of Service
              </Text>
              {' '}and{' '}
              <Text
                style={[styles.legalLink, { color: colors.accent }]}
                onPress={() => openLegalUrl('https://cove.app/privacy')}
              >
                Privacy Policy
              </Text>
              .
            </Text>
          </View>

          {/* Toggle navigation rows */}
          {mode === 'forgot' || mode === 'verify_otp' ? (
            <TouchableOpacity
              style={styles.toggleRow}
              onPress={() => {
                setMode('signin');
                setErrorMessage(null);
                setInfoMessage(null);
              }}
            >
              <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                Remember your password? <Text style={{ color: colors.accent, fontWeight: '700' }}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.toggleRow}
              onPress={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setErrorMessage(null);
                setInfoMessage(null);
              }}
            >
              <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                {mode === 'signup' ? 'Already have an account? ' : "Don't have an account yet? "}
                <Text style={{ color: colors.accent, fontWeight: '700' }}>
                  {mode === 'signup' ? 'Sign In' : 'Create one'}
                </Text>
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Guest Option (Critical for App Store Approval) */}
        <TouchableOpacity
          style={styles.guestBtn}
          onPress={handleContinueAsGuest}
        >
          <Text style={[styles.guestBtnText, { color: colors.textSecondary }]}>
            Continue as Guest (Offline Mode) →
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scrollContent: {
    padding: 24,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center'
  },
  header: {
    alignItems: 'center',
    marginBottom: 28
  },
  logo: {
    fontSize: 44,
    marginBottom: 8
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.3
  },
  brandSubtitle: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center'
  },
  card: {
    padding: 22,
    borderRadius: 18,
    borderWidth: 1
  },
  errorBox: {
    backgroundColor: '#FDEDEC',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14
  },
  errorText: {
    color: '#C0392B',
    fontSize: 13,
    fontWeight: '600'
  },
  infoBox: {
    backgroundColor: '#E8F8F5',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14
  },
  infoText: {
    color: '#0E6655',
    fontSize: 13,
    fontWeight: '600'
  },
  fieldGroup: {
    marginBottom: 16
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  label: {
    fontSize: 13,
    fontWeight: '600'
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600'
  },
  input: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16
  },
  otpInput: {
    fontSize: 22,
    letterSpacing: 6,
    textAlign: 'center',
    fontWeight: '700'
  },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6
  },
  loadingBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  loadingBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600'
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },
  legalDisclaimerBox: {
    marginTop: 14,
    alignItems: 'center',
    paddingHorizontal: 4
  },
  legalDisclaimerText: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center'
  },
  legalLink: {
    fontWeight: '700',
    textDecorationLine: 'underline'
  },
  toggleRow: {
    marginTop: 16,
    alignItems: 'center'
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '500'
  },
  guestBtn: {
    marginTop: 24,
    alignItems: 'center'
  },
  guestBtnText: {
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline'
  }
});
