import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView, Linking } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES } from '../constants/theme';

export const PremiumReverseTrialModal: React.FC = () => {
  const {
    user,
    themeMode,
    showPremiumModal,
    setShowPremiumModal,
    upgradeSubscriptionTier
  } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];

  return (
    <Modal
      visible={showPremiumModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowPremiumModal(false)}
    >
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Plans & Membership
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Current Plan: {user.subscriptionTier === 'FREE' ? 'Free Plan' : user.subscriptionTier === 'PREMIUM' ? 'Premium' : 'Lifetime Member'} • Quick-Adds Remaining: {user.aiSparksRemaining}
            </Text>

            <View style={[styles.freePromiseBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Text style={[styles.promiseTitle, { color: colors.textPrimary }]}>
                Free Forever Guarantee & Pre-Launch Notice
              </Text>
              <Text style={[styles.promiseBody, { color: colors.textSecondary }]}>
                Planning, daily capacity budgeting, transition buffers, rolling over unfinished tasks, and Bad Day Mode are 100% free and work offline. Digital in-app subscriptions activate upon App Store release via StoreKit 2 & Google Play Billing.
              </Text>
            </View>

            <View style={styles.tiersContainer}>
              {/* Free Tier Option */}
              <TouchableOpacity
                style={[
                  styles.tierCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: user.subscriptionTier === 'FREE' ? '#9CAF88' : colors.border
                  }
                ]}
                onPress={() => setShowPremiumModal(false)}
              >
                <Text style={[styles.tierName, { color: colors.textPrimary }]}>
                  Free Plan ($0.00)
                </Text>
                <Text style={[styles.tierDesc, { color: colors.textSecondary }]}>
                  Includes 50 bonus quick-adds. Unlimited full planning and manual task creation forever.
                </Text>
              </TouchableOpacity>

              {/* Monthly Tier Option */}
              <TouchableOpacity
                style={[
                  styles.tierCard,
                  {
                    backgroundColor: '#B5A6C9',
                    borderColor: user.subscriptionTier === 'PREMIUM' ? '#2A2236' : colors.border
                  }
                ]}
                onPress={() => upgradeSubscriptionTier('PREMIUM')}
              >
                <Text style={[styles.tierName, { color: '#2A2236' }]}>
                  Premium ($4.99 / month)
                </Text>
                <Text style={[styles.tierDesc, { color: '#2A2236' }]}>
                  Unlimited quick natural-language task entry and connected app synchronization.
                </Text>
              </TouchableOpacity>

              {/* Lifetime Unlock Option */}
              <TouchableOpacity
                style={[
                  styles.tierCard,
                  {
                    backgroundColor: '#9CAF88',
                    borderColor: user.subscriptionTier === 'LIFETIME' ? '#232E1E' : colors.border
                  }
                ]}
                onPress={() => upgradeSubscriptionTier('LIFETIME')}
              >
                <Text style={[styles.tierName, { color: '#232E1E' }]}>
                  Lifetime Access ($49.99 one-time)
                </Text>
                <Text style={[styles.tierDesc, { color: '#232E1E' }]}>
                  Pay once, keep forever. No subscription fees, and unlimited quick-adds.
                </Text>
              </TouchableOpacity>
            </View>

            {/* Legal terms & privacy notice for checkout */}
            <View style={styles.legalBox}>
              <Text style={[styles.legalText, { color: colors.textSecondary }]}>
                Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current billing cycle. By continuing, you agree to our{' '}
                <Text
                  style={[styles.legalLink, { color: colors.accent }]}
                  onPress={() => Linking.openURL('https://cove.app/terms').catch(() => {})}
                >
                  Terms of Service
                </Text>
                {' '}and{' '}
                <Text
                  style={[styles.legalLink, { color: colors.accent }]}
                  onPress={() => Linking.openURL('https://cove.app/privacy').catch(() => {})}
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => setShowPremiumModal(false)}
            >
              <Text style={[styles.closeBtnText, { color: colors.textPrimary }]}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 28, 30, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '85%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 14
  },
  freePromiseBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14
  },
  promiseTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4
  },
  promiseBody: {
    fontSize: 12,
    lineHeight: 17
  },
  tiersContainer: {
    gap: 10,
    marginBottom: 16
  },
  tierCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5
  },
  tierName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3
  },
  tierDesc: {
    fontSize: 12
  },
  closeBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '600'
  },
  legalBox: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: 4
  },
  legalText: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center'
  },
  legalLink: {
    fontWeight: '700',
    textDecorationLine: 'underline'
  }
});
