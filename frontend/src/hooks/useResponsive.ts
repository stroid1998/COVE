import { useWindowDimensions, DimensionValue } from 'react-native';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean; // >= 860px (can render split-pane side-by-side)
  contentPadding: number;
  maxContainerWidth: DimensionValue;
}

export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();

  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;
  const isWide = width >= 900;

  let contentPadding = 12;
  if (width >= 1024) {
    contentPadding = 32;
  } else if (width >= 768) {
    contentPadding = 20;
  }

  const maxContainerWidth = isWide ? 1280 : 760;

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isWide,
    contentPadding,
    maxContainerWidth
  };
}
