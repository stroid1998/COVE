import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { CapacityApi } from '../services/api';

interface VerifyEmailScreenProps {
  token: string;
  onDone: () => void;
}

export const VerifyEmailScreen: React.FC<VerifyEmailScreenProps> = ({ token, onDone }) => {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!token) {
        if (mounted) {
          setStatus('error');
          setMessage('Missing verification token.');
        }
        return;
      }
      try {
        const res = await CapacityApi.verifyEmail(token);
        if (!mounted) return;
        if (res?.success) {
          setStatus('success');
          setMessage(res.message || 'Email verified! You can now sign in.');
        } else {
          setStatus('error');
          setMessage('Invalid or expired verification link.');
        }
      } catch (err: any) {
        if (!mounted) return;
        setStatus('error');
        setMessage(err?.message || 'Invalid or expired verification link.');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [token]);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Email Verification</Text>
        {status === 'verifying' && <ActivityIndicator size="large" color="#5C7A67" style={styles.spinner} />}
        <Text style={styles.message}>{message}</Text>
        {status !== 'verifying' && (
          <TouchableOpacity style={styles.button} onPress={onDone}>
            <Text style={styles.buttonText}>Go to Sign In</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F5F0',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E0D8'
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2C2C2E',
    marginBottom: 16
  },
  spinner: {
    marginBottom: 16
  },
  message: {
    fontSize: 15,
    color: '#4A4A4F',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22
  },
  button: {
    backgroundColor: '#5C7A67',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600'
  }
});
