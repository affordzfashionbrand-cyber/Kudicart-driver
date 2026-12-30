import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import logo from '../../assets/logo.png';

export const SplashScreen = () => {
  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.brandGroup}>
        <Image
          source={logo}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.wordmark}>
          AFFORDZ<Text style={styles.wordmarkDot}>.</Text>
        </Text>
        <Text style={styles.subtitle}>DELIVERY PARTNER</Text>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandGroup: {
    alignItems: 'center',
  },
  logo: {
    width: 96,
    height: 96,
  },
  wordmark: {
    ...typography.h1,
    color: colors.text,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: spacing.m,
  },
  wordmarkDot: {
    color: colors.primary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: spacing.xs,
  },
});
