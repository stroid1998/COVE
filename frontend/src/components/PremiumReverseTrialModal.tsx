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
                  styles.secondaryTierCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: user.subscriptionTier === 'FREE' ? colors.accent : colors.border
                  }
                ]}
                onPress={() => setShowPremiumModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Continue with Free Plan"
              >
                <View style={styles.tierHeaderRow}>
                  <Text style={[styles.tierName, { color: colors.textPrimary }]}>
                    Free Plan
                  </Text>
                  <Text style={[styles.tierPrice, { color: colors.textPrimary }]}>
                    $0.00
                  </Text>
                </View>
                <Text style={[styles.tierFeatureLead, { color: colors.textSecondary }]}>
                  Base features:
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Full daily energy & capacity budgeting (100% offline)
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Visual timeline with automatic transition buffers
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Zero-guilt snowplow & Bad Day Mode (-50% load)
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Includes 50 starter quick-adds
                </Text>
              </TouchableOpacity>

              {/* Annual / Recommended Tier Option - Asymmetric Hero Card */}
              <TouchableOpacity
                style={[
                  styles.tierCard,
                  styles.heroTierCard,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.accent
                  }
                ]}
                onPress={() => upgradeSubscriptionTier('PREMIUM')}
                accessibilityRole="button"
                accessibilityLabel="Choose Premium Annual Plan"
              >
                {/* Single badge allowed per guidelines */}
                <View style={[styles.popularBadge, { backgroundColor: colors.accent }]}>
                  <Text style={styles.popularBadgeText}>Most Popular</Text>
                </View>

                <View style={styles.tierHeaderRow}>
                  <Text style={[styles.heroTierName, { color: colors.textPrimary }]}>
                    Premium Annual
                  </Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.heroPrice, { color: colors.textPrimary }]}>
                      $39.99<Text style={styles.pricePerYear}> / year</Text>
                    </Text>
                    <Text style={[styles.strikeThroughPrice, { color: colors.textMuted }]}>
                      $59.88/yr billed monthly
                    </Text>
                  </View>
                </View>

                <View style={[styles.savingsBadge, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={[styles.savingsText, { color: colors.accent }]}>
                    Save $19.89 / year (33% off)
                  </Text>
                </View>

                <Text style={[styles.tierFeatureLead, { color: colors.textPrimary, marginTop: 8 }]}>
                  Everything in Free Plan, plus:
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Unlimited natural-language quick-entry parser
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • End-to-end encrypted multi-device cloud synchronization
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Full ambient sound engine (Pink noise, ocean tides, Lo-Fi)
                </Text>

                <View style={[styles.heroCtaButton, { backgroundColor: colors.accent }]}>
                  <Text style={styles.heroCtaButtonText}>Choose Premium Annual</Text>
                </View>
              </TouchableOpacity>

              {/* Lifetime Unlock Option - Secondary Tier */}
              <TouchableOpacity
                style={[
                  styles.tierCard,
                  styles.secondaryTierCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: user.subscriptionTier === 'LIFETIME' ? colors.accent : colors.border
                  }
                ]}
                onPress={() => upgradeSubscriptionTier('LIFETIME')}
                accessibilityRole="button"
                accessibilityLabel="Unlock Lifetime Access"
              >
                <View style={styles.tierHeaderRow}>
                  <Text style={[styles.tierName, { color: colors.textPrimary }]}>
                    Lifetime Member
                  </Text>
                  <Text style={[styles.tierPrice, { color: colors.textPrimary }]}>
                    $49.99
                  </Text>
                </View>
                <Text style={[styles.tierFeatureLead, { color: colors.textSecondary }]}>
                  Everything in Premium, plus:
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • One-time payment, zero recurring subscription fees
                </Text>
                <Text style={[styles.tierBullet, { color: colors.textSecondary }]}>
                  • Permanent VIP member status and lifetime updates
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
    gap: 12,
    marginBottom: 16
  },
  tierCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1
  },
  secondaryTierCard: {
    opacity: 0.92
  },
  heroTierCard: {
    borderWidth: 2,
    padding: 16,
    position: 'relative'
  },
  popularBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8
  },
  popularBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  tierHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6
  },
  tierName: {
    fontSize: 15,
    fontWeight: '700'
  },
  heroTierName: {
    fontSize: 17,
    fontWeight: '800'
  },
  tierPrice: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  heroPrice: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums']
  },
  pricePerYear: {
    fontSize: 13,
    fontWeight: '500'
  },
  strikeThroughPrice: {
    fontSize: 11,
    textDecorationLine: 'line-through',
    marginTop: 2,
    fontVariant: ['tabular-nums']
  },
  savingsBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 6
  },
  savingsText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  tierFeatureLead: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4
  },
  tierBullet: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 2
  },
  heroCtaButton: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center'
  },
  heroCtaButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700'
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
