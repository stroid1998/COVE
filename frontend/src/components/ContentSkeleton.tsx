import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { THEME_PALETTES } from '../constants/theme';
import { ThemeMode } from '../types';

interface ContentSkeletonProps {
  themeMode: ThemeMode;
  statusText?: string;
}

export const ContentSkeleton: React.FC<ContentSkeletonProps> = ({
  themeMode,
  statusText = 'Preparing your calm space...'
}) => {
  const colors = THEME_PALETTES[themeMode];
  const shimmerBg = themeMode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

  return (
    <View style={styles.container}>
      {/* Contextual Status Copy */}
      <View style={styles.statusBox}>
        <Text style={[styles.statusText, { color: colors.textSecondary }]}>
          {statusText}
        </Text>
      </View>

      {/* Hero / Header Card Skeleton */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.shimmerLine, { backgroundColor: shimmerBg, width: '45%', height: 18 }]} />
        <View style={[styles.shimmerLine, { backgroundColor: shimmerBg, width: '85%', height: 12, marginTop: 8 }]} />
        <View style={[styles.shimmerLine, { backgroundColor: shimmerBg, width: '100%', height: 32, marginTop: 14, borderRadius: 8 }]} />
      </View>

      {/* Input Box Skeleton */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.shimmerLine, { backgroundColor: shimmerBg, width: '100%', height: 44, borderRadius: 10 }]} />
      </View>

      {/* Timeline Rows Skeleton */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.shimmerLine, { backgroundColor: shimmerBg, width: '35%', height: 16 }]} />
        <View style={[styles.timelineItem, { backgroundColor: shimmerBg }]} />
        <View style={[styles.timelineItem, { backgroundColor: shimmerBg }]} />
        <View style={[styles.timelineItem, { backgroundColor: shimmerBg }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 12
  },
  statusBox: {
    alignItems: 'center',
    paddingVertical: 8
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600'
  },
  card: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1
  },
  shimmerLine: {
    borderRadius: 4
  },
  timelineItem: {
    height: 52,
    borderRadius: 10,
    marginTop: 10
  }
});
