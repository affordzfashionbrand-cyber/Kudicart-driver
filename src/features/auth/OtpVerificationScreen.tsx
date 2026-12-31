import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { PrimaryButton } from '../../components/PrimaryButton';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { colors } from '../../theme/colors';
import { useAuthStore } from '../../store/useAuthStore';
import { KudiIcon } from '../../components/KudiIcon';
import { classifyOtpError } from '../../utils/errorHandling';
import { firebaseAuthService } from '../../services/firebaseAuth';

export const OtpVerificationScreen = ({ navigation, route }: any) => {
  const { phoneNumber, devOtp } = route.params || {};
  const [otpArray, setOtpArray] = useState<string[]>(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(30);
  const [autoDetectTimedOut, setAutoDetectTimedOut] = useState(false);
  const [autoDetectKey, setAutoDetectKey] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const inputs = useRef<Array<TextInput | null>>([]);
  const otpRef = useRef<string[]>(['', '', '', '', '', '']);
  const verifyInFlightRef = useRef(false);
  const resendInFlightRef = useRef(false);

  const updateOtp = (next: string[]) => {
    otpRef.current = next;
    setOtpArray(next);
  };

  // Formatted phone display without duplicated "+91" prefix
  const formattedPhone = useMemo(() => {
    const raw = (phoneNumber || '').replace(/[^0-9]/g, '');
    const clean = raw.slice(-10);
    return `+91 ${clean}`;
  }, [phoneNumber]);

  useEffect(() => {
    if (devOtp) {
      const digits = String(devOtp).split('').slice(0, 6);
      if (digits.length === 6) {
        updateOtp(digits);
      }
    }
  }, [devOtp]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e?.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (otpArray.join('').length > 0) {
      return;
    }
    setAutoDetectTimedOut(false);
    const timer = setTimeout(() => {
      setAutoDetectTimedOut(true);
    }, 30000);
    return () => clearTimeout(timer);
  }, [autoDetectKey]);

  // Listen for Android Firebase silent SMS auto-verification so users aren't stuck waiting
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    const unsubscribe = firebaseAuthService.onIdTokenChanged(async (idToken) => {
      if (!active || !idToken || verifyInFlightRef.current) return;
      // Only auto-complete when a phone OTP confirmation session was initiated
      if (!firebaseAuthService.hasPendingConfirmation()) return;
      verifyInFlightRef.current = true;
      setIsVerifying(true);
      setInlineError(null);
      try {
        await useAuthStore.getState().loginWithFirebaseAsync(idToken);
        firebaseAuthService.clearPendingConfirmation();
      } catch (err: any) {
        if (active) {
          const parsed = classifyOtpError(err, 'verify');
          setInlineError(parsed.message);
        }
      } finally {
        verifyInFlightRef.current = false;
        if (active) setIsVerifying(false);
      }
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (resendTimer > 0) {
      const interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [resendTimer]);

  useEffect(() => {
    // Auto-focus first input box on screen mount
    const timer = setTimeout(() => {
      inputs.current[0]?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  const handleOtpChange = (value: string, index: number) => {
    if (inlineError) {
      setInlineError(null);
    }
    if (resendNotice) {
      setResendNotice(null);
    }
    // 1. If cleared
    if (value === '') {
      const newOtp = [...otpRef.current];
      newOtp[index] = '';
      updateOtp(newOtp);
      return;
    }

    // 2. Only accept numeric digits
    const clean = value.replace(/[^0-9]/g, '');
    if (!clean) return;

    // 3. Handle pasting of full OTP code (4 to 6 digits)
    if (clean.length >= 4) {
      const digits = clean.slice(0, 6).split('');
      const newOtp = [...otpRef.current];
      for (let i = 0; i < 6; i++) {
        newOtp[i] = digits[i] || '';
      }
      updateOtp(newOtp);
      const nextFocus = Math.min(digits.length, 5);
      inputs.current[nextFocus]?.focus();
      return;
    }

    // 4. Handle rapid multi-character typing bursts (e.g. "12" or "123")
    if (clean.length >= 2) {
      const newOtp = [...otpRef.current];
      let targetIndex = index;
      // If box already had a digit and the burst starts with it, preserve existing
      // and write subsequent chars forward so fast typing never drops digits.
      for (let offset = 0; offset < clean.length && index + offset < 6; offset++) {
        newOtp[index + offset] = clean[offset];
        targetIndex = index + offset;
      }
      updateOtp(newOtp);
      const nextFocus = Math.min(targetIndex + 1, 5);
      inputs.current[nextFocus]?.focus();
      return;
    }

    // 5. Normal single-digit typing / replacement
    const newDigit = clean.slice(-1);
    const newOtp = [...otpRef.current];
    newOtp[index] = newDigit;
    updateOtp(newOtp);

    // Auto-advance to next box if not on the 6th box
    if (index < 5) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      if (!otpRef.current[index] && index > 0) {
        // Current box was already empty: jump to previous box and clear it
        const newOtp = [...otpRef.current];
        newOtp[index - 1] = '';
        updateOtp(newOtp);
        inputs.current[index - 1]?.focus();
      }
    }
  };

  const handleVerify = async () => {
    if (verifyInFlightRef.current || isVerifying || isResending) {
      return;
    }

    const code = otpArray.join('');
    if (code.length < 6) {
      setInlineError('Please enter the complete 6-digit OTP.');
      return;
    }

    verifyInFlightRef.current = true;
    setIsVerifying(true);
    setInlineError(null);
    setResendNotice(null);
    try {
      await useAuthStore.getState().confirmPhoneOtpAsync(phoneNumber, code);
    } catch (err: any) {
      const parsed = classifyOtpError(err, 'verify');
      setInlineError(parsed.message);
    } finally {
      verifyInFlightRef.current = false;
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0 || resendInFlightRef.current || isResending || isVerifying) {
      return;
    }

    resendInFlightRef.current = true;
    setIsResending(true);
    setInlineError(null);
    setResendNotice(null);
    try {
      const res = await useAuthStore.getState().sendPhoneOtpAsync(phoneNumber);
      updateOtp(['', '', '', '', '', '']);
      setResendTimer(30);
      setAutoDetectTimedOut(false);
      setAutoDetectKey((k) => k + 1);
      setResendNotice(`New OTP sent to ${formattedPhone}`);
      if ((res as any)?.devOtp) {
        const digits = String((res as any).devOtp).split('').slice(0, 6);
        if (digits.length === 6) {
          updateOtp(digits);
        }
      }
        setTimeout(() => {
          inputs.current[0]?.focus();
        }, 100);
      } catch (err: any) {
        const parsed = classifyOtpError(err, 'resend');
        setInlineError(parsed.message);
      } finally {
        resendInFlightRef.current = false;
        setIsResending(false);
      }
    };

  const fullCode = otpArray.join('');

  return (
    <ScreenContainer>
      {/* Top Header with standard back button */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation?.goBack()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <KudiIcon name="arrow-left" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verification</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContainer,
            keyboardHeight > 0 && {
              justifyContent: 'flex-start',
              paddingBottom: Platform.OS === 'android' ? spacing.xl : spacing.l,
            },
          ]}
          bounces={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>
              Sent to {formattedPhone}
              {devOtp ? ` (Dev Code: ${devOtp})` : ''}
            </Text>

            {/* OTP Input Section: Each box can be selected and edited directly */}
            <View style={styles.otpContainer}>
              {otpArray.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => (inputs.current[index] = ref)}
                  style={[
                    styles.inputBox,
                    focusedIndex === index && styles.inputFocused,
                    digit !== '' && styles.inputFilled,
                  ]}
                  value={digit}
                  onChangeText={(val) => handleOtpChange(val, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  onFocus={() => setFocusedIndex(index)}
                  onBlur={() => setFocusedIndex(null)}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                  selectTextOnFocus={true}
                  accessibilityLabel={`OTP digit ${index + 1} of 6`}
                  textContentType={index === 0 ? 'oneTimeCode' : 'none'}
                  autoComplete={index === 0 ? 'sms-otp' : 'off'}
                  // @ts-ignore
                  outlineStyle="none"
                />
              ))}
            </View>

            {Boolean(inlineError) && (
              <View style={styles.inlineErrorBox} accessibilityRole="alert">
                <KudiIcon name="error-circle" size={16} color="#DC2626" />
                <Text style={styles.inlineErrorText}>{inlineError}</Text>
              </View>
            )}

            {Boolean(resendNotice) && !inlineError && (
              <View style={styles.resendNoticeBox} accessibilityLiveRegion="polite">
                <KudiIcon name="check-circle" size={15} color="#15803D" />
                <Text style={styles.resendNoticeText}>{resendNotice}</Text>
              </View>
            )}

            <View style={styles.resendContainer}>
              {isResending ? (
                <View style={styles.resendingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.resendText}>Sending a new OTP...</Text>
                </View>
              ) : (
                <Text style={styles.resendText}>
                  Didn't receive the OTP?{' '}
                  {resendTimer > 0 ? (
                    <Text style={styles.resendTimerText}>
                      Resend in {resendTimer}s
                    </Text>
                  ) : (
                    <Text
                      style={styles.resendLink}
                      onPress={handleResend}
                      accessibilityRole="button"
                      accessibilityLabel="Resend OTP"
                    >
                      Resend OTP
                    </Text>
                  )}
                </Text>
              )}
            </View>

            {fullCode.length === 0 && !inlineError && !isResending && (
              <View style={styles.autoReadContainer}>
                {autoDetectTimedOut ? (
                  <Text style={styles.autoReadTimeoutText}>
                    Auto-detection timed out. Please enter the 6-digit OTP from your SMS manually.
                  </Text>
                ) : (
                  <>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.autoReadText}>
                      Waiting for OTP to be detected…
                    </Text>
                  </>
                )}
              </View>
            )}
          </View>

          <View
            style={[
              styles.footer,
              keyboardHeight > 0 && styles.footerWithKeyboard,
            ]}
          >
            <PrimaryButton
              title="Verify OTP"
              onPress={handleVerify}
              disabled={fullCode.length !== 6 || isVerifying || isResending}
              loading={isVerifying}
              style={styles.verifyButton}
              textStyle={styles.verifyButtonText}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.m,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2DED7',
    gap: 8,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    padding: spacing.l,
    justifyContent: 'space-between',
  },
  content: {
    marginTop: spacing.l,
  },
  title: {
    ...typography.h2,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginVertical: spacing.s,
  },
  inputBox: {
    width: 44,
    height: 56,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 12,
    backgroundColor: colors.white,
    fontSize: 22,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    padding: 0,
    // @ts-ignore
    outlineStyle: 'none',
  },
  inputFocused: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  inputFilled: {
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  autoReadContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  autoReadText: {
    ...typography.bodyLarge,
    color: colors.textSecondary,
    marginLeft: spacing.s,
  },
  autoReadTimeoutText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: spacing.l,
  },
  resendText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  resendTimerText: {
    ...typography.body,
    color: colors.textMuted,
  },
  resendLink: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
  },
  inlineErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: spacing.m,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#991B1B',
    lineHeight: 18,
  },
  resendNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.s,
  },
  resendNoticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#15803D',
  },
  resendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footer: {
    marginTop: spacing.xxl,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  footerWithKeyboard: {
    marginTop: spacing.l,
    marginBottom: spacing.m,
  },
  verifyButton: {
    height: 56,
    borderRadius: 16,
  },
  verifyButtonText: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
