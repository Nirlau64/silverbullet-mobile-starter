import React, { useState } from 'react';
import { StyleSheet, View, Text, Button, SafeAreaView, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from './utils/Theme';
import AppConfig from './utils/AppConfig';

interface AuthProps {
  onLoginSuccess: (token: string) => void;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  const { colors, isDark } = useTheme();
  const [showWebView, setShowWebView] = useState(false);
  const [loading, setLoading] = useState(false);

  // Basis URL aus Config
  const WIKI_URL = AppConfig.WIKI_URL;
  const isCloudflare = !!AppConfig.CLOUDFLARE_ACCESS.CLIENT_ID;

  const handleNavigationStateChange = (navState: any) => {
    // When we are back on the main page after login
    if (navState.url.startsWith(WIKI_URL) && !navState.url.includes('cdn-cgi/access')) {
      console.log('Login successful on URL:', navState.url);
      // Here you could extract the token if needed
    }
  };

  if (showWebView) {
    return (
      <SafeAreaView style={[styles.webViewContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.borderSecondary }]}>
          <Button title="Cancel" onPress={() => setShowWebView(false)} color={colors.primary} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isCloudflare ? 'Cloudflare Login' : 'Login'}
          </Text>
        </View>
        <WebView
          source={{ uri: WIKI_URL }}
          onNavigationStateChange={handleNavigationStateChange}
          startInLoadingState={true}
          renderLoading={() => <ActivityIndicator size="large" color={colors.primary} style={styles.loading} />}
          sharedCookiesEnabled={true}
          thirdPartyCookiesEnabled={true}
          style={{ backgroundColor: colors.background }}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.primary }]}>{AppConfig.APP_TITLE}</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {isCloudflare ? 'Secured by Cloudflare Zero Trust' : AppConfig.APP_SUBTITLE}
      </Text>
      <View style={styles.buttonContainer}>
        <Button
          title="Login Now"
          onPress={() => setShowWebView(true)}
          color={colors.primary}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 40,
    textAlign: 'center',
  },
  buttonContainer: {
    width: '100%',
    paddingHorizontal: 40,
  },
  webViewContainer: {
    flex: 1,
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    marginTop: 30,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 20,
  },
  loading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
  },
});

