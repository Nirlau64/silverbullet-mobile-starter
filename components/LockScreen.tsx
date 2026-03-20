import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useTheme } from '../utils/Theme';

interface LockScreenProps {
  onUnlock: () => void;
}

const BIOMETRIC_HINT_KEY = 'biometric_auth_hint';

export default function LockScreen({ onUnlock }: LockScreenProps) {
  const { colors, isDark } = useTheme();
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    checkDeviceSupport();
  }, []);

  const checkDeviceSupport = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    setIsSupported(compatible);
    
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!compatible || !enrolled) {
      // If no biometrics available, we unlock directly for now or show message
      // In a high-security app, we would require a PIN fallback.
      onUnlock();
      return;
    }
    
    // Automatically start on first load
    authenticate();
  };

  const authenticate = async () => {
    setIsAuthenticating(true);
    setError(null);
    try {
      // 1. Standard Authentication via OS Dialog
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock SilverBullet',
        fallbackLabel: 'Use Passcode',
        disableDeviceFallback: false,
        cancelLabel: 'Cancel',
      });

      if (result.success) {
        // 2. Hardening: Try to read a protected key from SecureStore.
        // This enforces hardware-bound unlocking (no UI state bypass possible).
        try {
          let hint = await SecureStore.getItemAsync(BIOMETRIC_HINT_KEY, {
            requireAuthentication: true,
          });
          
          if (!hint) {
            await SecureStore.setItemAsync(BIOMETRIC_HINT_KEY, 'authorized', {
              requireAuthentication: true,
            });
          }
          onUnlock();
        } catch (secureStoreError) {
          console.error('SecureStore Auth Error:', secureStoreError);
          setError('Hardware Security Module denied access.');
        }
      } else {
        setError('Authentication failed.');
      }
    } catch (e) {
      setError('An error occurred.');
      console.error(e);
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.iconContainer, { backgroundColor: isDark ? colors.surface : colors.secondary }]}>
          <Text style={{ fontSize: 60 }}>🔐</Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>SilverBullet Wiki</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          App protected by Biometrics
        </Text>

        {error && (
          <Text style={[styles.error, { color: '#ff4444' }]}>{error}</Text>
        )}

        {isAuthenticating ? (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
        ) : (
          <TouchableOpacity 
            style={[styles.button, { backgroundColor: colors.primary }]} 
            onPress={authenticate}
          >
            <Text style={styles.buttonText}>Unlock Now</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={[styles.footer, { color: colors.textSecondary }]}>
        Secure Mode Active
      </Text>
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
  content: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 300,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    ...Platform.select({
      android: { elevation: 8 },
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5 }
    })
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 40,
    textAlign: 'center',
  },
  button: {
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 30,
    width: '100%',
    alignItems: 'center',
    ...Platform.select({
      android: { elevation: 4 },
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 3 }
    })
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  error: {
    marginBottom: 20,
    textAlign: 'center',
    fontWeight: '500',
  },
  loader: {
    marginTop: 20,
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    fontSize: 12,
    opacity: 0.6,
  }
});
