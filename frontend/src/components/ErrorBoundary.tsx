import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: ''
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Render error'
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.warn('[Cove ErrorBoundary Caught Render Error]:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>
            {this.props.fallbackTitle ?? 'Timeline section paused'}
          </Text>
          <Text style={styles.subtitle}>
            A visual block encountered a display issue. Your tasks are safely stored.
          </Text>
          <TouchableOpacity style={styles.button} onPress={this.handleReset}>
            <Text style={styles.buttonText}>Reload section</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    marginVertical: 12,
    borderRadius: 14,
    backgroundColor: '#EFECE6',
    borderWidth: 1,
    borderColor: '#DCD7CE',
    alignItems: 'center'
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C2A29',
    marginBottom: 6
  },
  subtitle: {
    fontSize: 14,
    color: '#5C5854',
    textAlign: 'center',
    marginBottom: 14
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#9CAF88'
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#232E1E'
  }
});
