import React, { useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar
} from 'react-native';
import { useCapacityStore } from './src/store/useCapacityStore';
import { THEME_PALETTES } from './src/constants/theme';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import {
  TopNavBar,
  MobileTopBar,
  BottomTabBar,
  ScreenRouter
} from './src/navigation/AppNavigator';
import { RamBudgetModal } from './src/components/RamBudgetModal';
import { PremiumReverseTrialModal } from './src/components/PremiumReverseTrialModal';
import { useResponsive } from './src/hooks/useResponsive';

export default function App(): React.JSX.Element {
  const {
    themeMode,
    activeScreen,
    statusBanner,
    setStatusBanner,
    initializeApp
  } = useCapacityStore();

  const { isMobile, contentPadding, maxContainerWidth } = useResponsive();
  const colors = THEME_PALETTES[themeMode];

  useEffect(() => {
    initializeApp();
  }, [initializeApp]);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = setTimeout(() => {
      setStatusBanner(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [statusBanner, setStatusBanner]);

  const isFullscreenFlow = activeScreen === 'onboarding' || activeScreen === 'auth';

  return (
    <ErrorBoundary fallbackTitle="Cove recovering">
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar
          barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'}
          backgroundColor={colors.surface}
        />

        {/* 1. Persistent Top Header for Desktop & Tablet */}
        {!isMobile && !isFullscreenFlow && <TopNavBar />}

        {/* 2. Persistent Compact Top Header for Mobile */}
        {isMobile && !isFullscreenFlow && <MobileTopBar />}

        {/* 3. Main Scrollable Content Area */}
        <ScrollView
          style={styles.mainScrollView}
          contentContainerStyle={[
            styles.scrollContainer,
            {
              backgroundColor: colors.background,
              paddingHorizontal: isFullscreenFlow ? 12 : contentPadding,
              paddingTop: isMobile ? 12 : 20,
              paddingBottom: isMobile ? 24 : 36
            }
          ]}
        >
          <View style={[styles.maxWidthWrapper, { maxWidth: maxContainerWidth }]}>
            {/* Feedback Status Banner */}
            {statusBanner && (
              <TouchableOpacity
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderActive
                  }
                ]}
                onPress={() => setStatusBanner(null)}
              >
                <Text style={[styles.statusBannerText, { color: colors.textPrimary }]}>
                  {statusBanner}
                </Text>
                <Text style={[styles.dismissText, { color: colors.textMuted }]}>Dismiss</Text>
              </TouchableOpacity>
            )}

            {/* Active Screen View */}
            <ScreenRouter />
          </View>
        </ScrollView>

        {/* 4. Persistent Bottom Navigation Tab Bar for Mobile (Pinned outside ScrollView) */}
        {isMobile && !isFullscreenFlow && <BottomTabBar />}

        {/* Global Modals */}
        <RamBudgetModal />
        <PremiumReverseTrialModal />
      </SafeAreaView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    height: '100%'
  },
  mainScrollView: {
    flex: 1
  },
  scrollContainer: {
    flexGrow: 1,
    alignItems: 'center'
  },
  maxWidthWrapper: {
    width: '100%'
  },
  statusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 12
  },
  statusBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1
  },
  dismissText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 10
  }
});
