import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { PrimaryButton } from '../../components/PrimaryButton';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { colors } from '../../theme/colors';
import { useAuthStore } from '../../store/useAuthStore';
import { permissionService } from '../../services/permissionService';
import { getFriendlyErrorMessage } from '../../utils/errorHandling';
import logo from '../../assets/logo.png';

export const PhoneLoginScreen = ({ navigation }: any) => {
  const [phone, setPhone] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isTouched, setIsTouched] = useState(false);
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Validation rules for Indian mobile numbers:
  // 1. Must start with 6, 7, 8, or 9 (National Numbering Plan of India)
  // 2. Exactly 10 digits
  // 3. Reject all identical digits (e.g. 9999999999, 8888888888)
  // 4. Reject dummy sequential sequences (e.g. 1234567890, 0123456789)
  const isStartsWithValid = phone.length === 0 || /^[6-9]/.test(phone);
  const isTenDigits = phone.length === 10;
  const isAllSameDigits = /^([0-9])\1{9}$/.test(phone);
  const isDummySeq = phone === '1234567890' || phone === '0123456789' || phone === '9876543210';

  const isValidPhone =
    isTenDigits &&
    /^[6-9]\d{9}$/.test(phone) &&
    !isAllSameDigits &&
    !isDummySeq;

  const showError = Boolean(
    !isValidPhone &&
      (isTouched || (phone.length > 0 && (!isStartsWithValid || isTenDigits))),
  );

  const handlePhoneChange = (text: string) => {
    let digits = text.replace(/[^0-9]/g, '');
    if (digits.length > 10) {
      if (digits.startsWith('91') && digits.length === 12) {
        digits = digits.slice(2);
      } else if (digits.startsWith('0') && digits.length === 11) {
        digits = digits.slice(1);
      } else {
        digits = digits.slice(-10);
      }
    }
    setPhone(digits.slice(0, 10));
    setIsTouched(true);
    if (submitError) setSubmitError(null);
  };

  useEffect(() => {
    // Request operating system permissions immediately on phone number screen entry
    permissionService.request('location').catch(() => {});
    permissionService.request('notifications').catch(() => {});
  }, []);

  const handleGetOtp = async () => {
    setSubmitError(null);
    if (!isValidPhone) {
      setIsTouched(true);
      return;
    }
    if (!isTermsAccepted) {
      setTermsError('Please accept the Terms and Conditions to continue.');
      return;
    }
    setTermsError(null);

    setIsLoading(true);
    try {
      // Ensure real OS permissions are prompted directly on this screen before dispatching OTP
      try {
        const locStatus = await permissionService.check('location');
        if (locStatus !== 'granted') {
          await permissionService.request('location');
        }
      } catch (_) {}

      try {
        const notifStatus = await permissionService.check('notifications');
        if (notifStatus !== 'granted') {
          await permissionService.request('notifications');
        }
      } catch (_) {}

      const fullPhone = `+91${phone}`;
      const res = await useAuthStore.getState().sendPhoneOtpAsync(fullPhone);
      setIsLoading(false);
      navigation.navigate('OtpVerification', {
        phoneNumber: fullPhone,
        devOtp: (res as any)?.devOtp,
      });
    } catch (err: any) {
      setIsLoading(false);
      setSubmitError(
        getFriendlyErrorMessage(err, 'Failed to dispatch OTP. Please check your network and try again.'),
      );
    }
  };


  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} bounces={false}>
          <View style={styles.header}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
            <Text style={styles.brandTitle}>
              AFFORDZ<Text style={styles.brandDot}>.</Text>
            </Text>
            <Text style={styles.portalSubtitle}>Delivery Partner Portal</Text>
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Mobile Number</Text>

            <View
              style={[
                styles.inputContainer,
                isFocused && styles.inputFocused,
                showError && styles.inputError,
              ]}
            >
              <View style={styles.prefixContainer}>
                <Text style={styles.prefixText}>+91</Text>
              </View>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={handlePhoneChange}
                placeholder="Enter mobile number"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
                onFocus={() => setIsFocused(true)}
                onBlur={() => {
                  setIsFocused(false);
                  setIsTouched(true);
                }}
              />
            </View>

            {showError && (
              <Text style={styles.validationError}>
                Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.
              </Text>
            )}

            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => {
                setIsTermsAccepted(!isTermsAccepted);
                if (termsError) setTermsError(null);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <View style={[styles.checkbox, isTermsAccepted && styles.checkboxChecked]}>
                {isTermsAccepted && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkboxText}>
                I have read and agree to{' '}
                <Text
                  style={styles.linkText}
                  onPress={(e) => {
                    // @ts-ignore
                    if (e && e.stopPropagation) e.stopPropagation();
                    navigation.navigate('TermsAndConditions');
                  }}
                >
                  Terms and Conditions
                </Text>
                {' '}and{' '}
                <Text
                  style={styles.linkText}
                  onPress={(e) => {
                    // @ts-ignore
                    if (e && e.stopPropagation) e.stopPropagation();
                    navigation.navigate('PrivacyPolicy');
                  }}
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </TouchableOpacity>
            {Boolean(termsError) && (
              <Text style={styles.validationError}>{termsError}</Text>
            )}
            <View style={styles.publicLinksRow}>
              <TouchableOpacity
                onPress={() => {
                  Linking.openURL('https://affordz.com/privacy-policy').catch(() => {});
                }}
                accessibilityRole="link"
                accessibilityLabel="Open Online Privacy Policy"
              >
                <Text style={styles.publicLinkText}>Online Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={styles.publicLinkSeparator}>•</Text>
              <TouchableOpacity
                onPress={() => {
                  Linking.openURL('https://affordz.com/delete-account').catch(() => {});
                }}
                accessibilityRole="link"
                accessibilityLabel="Account Deletion Policy"
              >
                <Text style={styles.publicLinkText}>Delete Account</Text>
              </TouchableOpacity>
            </View>
            {Boolean(submitError) && (
              <View
                style={{
                  marginTop: spacing.m,
                  padding: 12,
                  borderRadius: 10,
                  backgroundColor: '#FEF2F2',
                  borderWidth: 1,
                  borderColor: '#FECACA',
                }}
                accessibilityRole="alert"
              >
                <Text style={{ color: '#991B1B', fontSize: 13, fontWeight: '600' }}>
                  {submitError}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <PrimaryButton
              title="Get OTP →"
              onPress={handleGetOtp}
              disabled={!isValidPhone || !isTermsAccepted || isLoading}
              loading={isLoading}
              style={styles.getOtpButton}
              textStyle={styles.getOtpButtonText}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    padding: spacing.l,
  },
  header: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
  logo: {
    width: 68,
    height: 68,
  },
  brandTitle: {
    ...typography.h1,
    color: colors.text,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: spacing.s,
  },
  brandDot: {
    color: colors.primary,
  },
  portalSubtitle: {
    ...typography.h4,
    color: colors.primaryDark,
    marginTop: spacing.xs,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  content: {
    marginTop: spacing.xxl,
  },
  title: {
    ...typography.h2,
    fontWeight: '600',
    marginBottom: spacing.m,
  },
  inputContainer: {
    flexDirection: 'row',
    height: 56,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 16,
    backgroundColor: colors.white,
    alignItems: 'center',
    overflow: 'hidden',
  },
  inputFocused: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: colors.danger,
    borderWidth: 1.5,
  },
  prefixContainer: {
    paddingLeft: spacing.l,
    paddingRight: spacing.m,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderColor: colors.border,
    height: 28,
    marginRight: spacing.s,
  },
  prefixText: {
    ...typography.bodyLarge,
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    flex: 1,
    height: 56,
    paddingVertical: 0,
    paddingRight: spacing.l,
    fontSize: 17,
    color: colors.text,
    fontWeight: '500',
    letterSpacing: 0.3,
    // @ts-ignore - RN Web outline fix
    outlineStyle: 'none',
  },
  validationError: {
    ...typography.caption,
    color: colors.danger,
    marginTop: spacing.s,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: spacing.xl,
    paddingVertical: 4,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 4,
    marginRight: spacing.m,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
    backgroundColor: colors.white,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13,
  },
  checkboxText: {
    ...typography.bodySmall,
    flex: 1,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '500',
  },
  publicLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.m,
    gap: 8,
  },
  publicLinkText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  publicLinkSeparator: {
    ...typography.caption,
    color: colors.textMuted,
  },
  footer: {
    marginTop: spacing.xxl,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  getOtpButton: {
    height: 56,
    borderRadius: 16,
  },
  getOtpButtonText: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
