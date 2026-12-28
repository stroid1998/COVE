import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';
import { Category } from '../types';

interface BadgeItem {
  icon: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

export const StatsScreen: React.FC = () => {
  const { user, tasks, themeMode, capacityMetaphor } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];

  const completedTasks = tasks.filter((t) => t.isCompleted);
  const totalCompletedCost = completedTasks.reduce((sum, t) => sum + t.ramCost, 0);

  // Compute category distribution
  const categories: Category[] = ['FOCUS', 'ADMIN', 'MEETINGS', 'REST'];
  const categoryStats = categories.map((cat) => {
    const catTasks = tasks.filter((t) => t.category === cat);
    const catCost = catTasks.reduce((sum, t) => sum + t.ramCost, 0);
    const totalCost = tasks.reduce((sum, t) => sum + t.ramCost, 0) || 1;
    const percentage = Math.round((catCost / totalCost) * 100);
    return {
      category: cat,
      meta: CATEGORY_CONFIG[cat],
      count: catTasks.length,
      cost: catCost,
      percentage
    };
  });

  const badges: BadgeItem[] = [
    {
      icon: '🛡️',
      title: 'Protected Boundary',
      desc: 'Set and respected a daily energy budget.',
      unlocked: true
    },
    {
      icon: '🛋️',
      title: 'Rest is Productive',
      desc: 'Scheduled decompression and survival routines.',
      unlocked: tasks.some((t) => t.category === 'REST')
    },
    {
      icon: '🚜',
      title: 'Guilt-Free Snowplow',
      desc: 'Rolled over tasks to tomorrow without self-judgment.',
      unlocked: tasks.some((t) => t.isRolledOver)
    },
    {
      icon: '🌊',
      title: 'Riding the Wave',
      desc: 'Maintained flow using Hyperfocus time extension.',
      unlocked: true
    }
  ];

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Screen Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          📈 Anti-Streak Insights & XP
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Zero guilt. No broken streaks. Your progress stays yours forever, even after weeks away.
        </Text>
      </View>

      {/* Hero XP Card */}
      <View style={[styles.xpHeroCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.accent }]}>
        <View style={styles.xpCircle}>
          <Text style={[styles.xpValue, { color: colors.textPrimary }]}>{user.xpPoints}</Text>
          <Text style={[styles.xpUnit, { color: colors.textMuted }]}>LIFETIME XP</Text>
        </View>
        <View style={styles.xpDetails}>
          <Text style={[styles.xpHeadline, { color: colors.textPrimary }]}>
            Permanent Cognitive Restored XP
          </Text>
          <Text style={[styles.xpPromise, { color: colors.textSecondary }]}>
            Every completed task rewards XP based on cognitive load. Unlike rigid streaks, this number NEVER drops to zero if you need time to rest.
          </Text>
          <View style={styles.xpSubStats}>
            <Text style={[styles.statItem, { color: colors.textPrimary }]}>
              ✓ {completedTasks.length} tasks completed
            </Text>
            <Text style={[styles.statItem, { color: colors.textPrimary }]}>
              {meta.symbol} {totalCompletedCost} {meta.unit} invested
            </Text>
          </View>
        </View>
      </View>

      {/* Energy Balance by Category */}
      <View style={[styles.section, { borderTopColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Cognitive Energy Distribution
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Where your {meta.unit.toLowerCase()} are allocated across work, life, and recovery:
        </Text>

        <View style={styles.categoryBarsList}>
          {categoryStats.map((item) => (
            <View key={item.category} style={styles.catStatRow}>
              <View style={styles.catLabelRow}>
                <View style={styles.catBadgeWrap}>
                  <View style={[styles.catDot, { backgroundColor: item.meta.pastelColor }]} />
                  <Text style={[styles.catName, { color: colors.textPrimary }]}>
                    {item.meta.label}
                  </Text>
                </View>
                <Text style={[styles.catPercent, { color: colors.textSecondary }]}>
                  {item.cost} {meta.unit} ({item.percentage}%)
                </Text>
              </View>

              {/* Progress Bar */}
              <View style={[styles.barTrack, { backgroundColor: colors.background }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.max(4, item.percentage)}%`,
                      backgroundColor: item.meta.pastelColor
                    }
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Anti-Guilt Celebrations */}
      <View style={[styles.section, { borderTopColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Neurodivergent Affirmations
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Milestones that celebrate self-compassion, pacing, and executive resilience:
        </Text>

        <View style={styles.badgesGrid}>
          {badges.map((b) => (
            <View
              key={b.title}
              style={[
                styles.badgeCard,
                {
                  backgroundColor: b.unlocked ? colors.background : colors.surfaceElevated,
                  borderColor: b.unlocked ? '#9CAF88' : colors.border,
                  opacity: b.unlocked ? 1 : 0.6
                }
              ]}
            >
              <Text style={styles.badgeIcon}>{b.icon}</Text>
              <Text style={[styles.badgeTitle, { color: colors.textPrimary }]}>{b.title}</Text>
              <Text style={[styles.badgeDesc, { color: colors.textSecondary }]}>{b.desc}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20
  },
  header: {
    marginBottom: 16
  },
  title: {
    fontSize: 20,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18
  },
  xpHeroCard: {
    flexDirection: 'row',
    padding: 20,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
    marginBottom: 16
  },
  xpCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#9CAF88',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6
  },
  xpValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#232E1E',
    fontVariant: ['tabular-nums']
  },
  xpUnit: {
    fontSize: 9,
    fontWeight: '800',
    color: '#232E1E',
    marginTop: 2
  },
  xpDetails: {
    flex: 1,
    minWidth: 200
  },
  xpHeadline: {
    fontSize: 18,
    fontWeight: '800'
  },
  xpPromise: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17
  },
  xpSubStats: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8
  },
  statItem: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums']
  },
  section: {
    paddingTop: 16,
    borderTopWidth: 1,
    marginBottom: 16
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700'
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12
  },
  categoryBarsList: {
    gap: 12
  },
  catStatRow: {
    gap: 4
  },
  catLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  catBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  catDot: {
    width: 10,
    height: 10,
    borderRadius: 5
  },
  catName: {
    fontSize: 13,
    fontWeight: '600'
  },
  catPercent: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums']
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden'
  },
  barFill: {
    height: '100%',
    borderRadius: 4
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  badgeCard: {
    flex: 1,
    minWidth: 140,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5
  },
  badgeIcon: {
    fontSize: 22,
    marginBottom: 4
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2
  },
  badgeDesc: {
    fontSize: 11,
    lineHeight: 15
  }
});
