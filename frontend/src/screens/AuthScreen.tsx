import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES } from '../constants/theme';

export const AuthScreen: React.FC = () => {
  const { themeMode, loginUser, registerUser, setActiveScreen } = useCapacityStore();
  const colors = THEME_PALETTES[themeMode];

  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (isSignUp) {
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters for account security.');
        return;
      }
    } else {
      if (!password) {
        setErrorMessage('Please enter your password.');
        return;
      }
    }

    setErrorMessage(null);
    const res = isSignUp
      ? await registerUser(trimmedEmail, password, name.trim() || undefined)
      : await loginUser(trimmedEmail, password);

    if (res && !res.success) {
      setErrorMessage(res.error || 'Authentication failed. Please verify your credentials.');
    }
  };

  const handleContinueAsGuest = () => {
    setActiveScreen('home');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Brand Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>🏝️</Text>
          <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>Cove</Text>
          <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
            {isSignUp ? 'Create your calm account' : 'Welcome back to your safe space'}
          </Text>
        </View>

        {/* Auth Box */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {isSignUp && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Your Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
                placeholder="What should we call you?"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Email Address</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Password</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.accent }]}
            onPress={handleSubmit}
            activeOpacity={0.8}
          >
            <Text style={styles.submitBtnText}>
              {isSignUp ? 'Create Account' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          {/* Toggle Login / Signup */}
          <TouchableOpacity
            style={styles.toggleRow}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setErrorMessage(null);
            }}
          >
            <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account yet? Create one"}
            </Text>
          </TouchableOpacity>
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
  fieldGroup: {
    marginBottom: 16
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6
  },
  input: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15
  },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18
  },
  divider: {
    flex: 1,
    height: 1
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 12
  },
  socialBtn: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10
  },
  socialBtnText: {
    fontSize: 14,
    fontWeight: '600'
  },
  toggleRow: {
    marginTop: 12,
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
