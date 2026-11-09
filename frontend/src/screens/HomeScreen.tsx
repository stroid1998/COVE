import React from 'react';
import { View, StyleSheet } from 'react-native';
import { RamBatteryHeader } from '../components/RamBatteryHeader';
import { ProgressiveInput } from '../components/ProgressiveInput';
import { TimelineView } from '../components/TimelineView';
import { ContentSkeleton } from '../components/ContentSkeleton';
import { useCapacityStore } from '../store/useCapacityStore';

export const HomeScreen: React.FC = () => {
  const isLoading = useCapacityStore((s) => s.isLoading);
  const themeMode = useCapacityStore((s) => s.themeMode);

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ContentSkeleton themeMode={themeMode} statusText="Harmonizing daily capacity & schedule..." />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 1. Daily Capacity Battery, Anti-Streak XP, & Bad Day Mode */}
      <RamBatteryHeader />

      {/* 2. Progressive Disclosure Input ("What's on your mind?") */}
      <ProgressiveInput />

      {/* 3. Visual Timeline with Automatic 15m Buffers, Now Anchor, Hyperfocus & Snowplow */}
      <TimelineView />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%'
  }
});
