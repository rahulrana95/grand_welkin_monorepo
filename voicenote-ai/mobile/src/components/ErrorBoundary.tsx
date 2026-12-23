import React from 'react';
import { Pressable, SafeAreaView, Text, View } from 'react-native';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: '#131519',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: '#1A1D23',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#2C313B',
              padding: 20,
              gap: 12,
              width: '100%',
            }}
          >
            <Text style={{ color: '#E2E5EC', fontSize: 17, fontWeight: '700' }}>
              Something went wrong
            </Text>
            <Text style={{ color: '#939AA8', fontSize: 13 }}>{this.state.message}</Text>
            <Pressable
              onPress={() => this.setState({ hasError: false, message: '' })}
              style={{
                backgroundColor: '#7F8FFF',
                borderRadius: 10,
                paddingVertical: 11,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#111318', fontSize: 14, fontWeight: '700' }}>
                Reload Screen
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}
