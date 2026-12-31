import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  StyleSheet,
} from 'react-native';
import { KudiIcon } from '../../components/KudiIcon';
import { colors } from '../../theme/colors';
import { usePermissionStore } from '../../store/usePermissionStore';
import { useAuthStore } from '../../store/useAuthStore';
import { PermissionKey } from '../../services/permissionService';

export interface PermissionStep {
  key: PermissionKey;
  iconName: 'navigation' | 'camera' | 'notifications' | 'phone';
  dialogTitle: string;
  description: string;
  essentialTag: string;
  isProminentDisclosure?: boolean;
  disclosureDetails?: string[];
  declineLabel?: string;
  allowLabel?: string;
}

export const ALL_PERMISSION_STEPS: PermissionStep[] = [
  {
    key: 'location',
    iconName: 'navigation',
    dialogTitle: 'Location Access for Deliveries',
    description:
      'Affordz Driver uses your location to navigate routes between darkstore hubs and customers, verify arrivals, and support active deliveries.',
    essentialTag: 'Required for order navigation',
    declineLabel: 'Not Now',
    allowLabel: 'Allow',
  },
  {
    key: 'backgroundLocation',
    iconName: 'navigation',
    dialogTitle: 'Background Location Disclosure',
    description:
      'Affordz Driver collects background GPS location only during active deliveries (PICKED_UP to OUT_FOR_DELIVERY) to power live customer and operations order tracking when your screen is locked or navigation is open. Background tracking stops automatically on delivery completion.',
    essentialTag: 'Active deliveries only • Stops on completion',
    isProminentDisclosure: true,
    disclosureDetails: [
      'Data collected: Background GPS location coordinates.',
      'Why it is needed: Live customer & ops order tracking only during active deliveries (PICKED_UP → OUT_FOR_DELIVERY).',
      'When it stops: Stops automatically when the delivery is DELIVERED, CANCELLED, or FAILED.',
    ],
    declineLabel: 'Decline',
    allowLabel: 'Continue',
  },
  {
    key: 'camera',
    iconName: 'camera',
    dialogTitle: 'Camera Access for Delivery Proof',
    description:
      'Affordz Driver uses your camera to photograph parcel drop-offs, inspect Try & Buy return packages, and capture verification photos.',
    essentialTag: 'Proof of delivery capture',
    declineLabel: 'Not Now',
    allowLabel: 'Allow',
  },
  {
    key: 'notifications',
    iconName: 'notifications',
    dialogTitle: 'Order & Dispatch Notifications',
    description:
      'Enable notifications to receive real-time order alerts, dispatch updates, and delivery reminders from Affordz Driver.',
    essentialTag: 'Instant order dispatch alerts',
    declineLabel: 'Not Now',
    allowLabel: 'Allow',
  },
  {
    key: 'phoneDialer',
    iconName: 'phone',
    dialogTitle: 'Customer & Hub Calling',
    description:
      'Affordz Driver opens your device phone dialer so you can call customers and hub dispatchers during active deliveries without accessing contacts or call logs.',
    essentialTag: 'Uses system phone dialer',
    declineLabel: 'Not Now',
    allowLabel: 'Continue',
  },
];

export const DevicePermissionModal = () => {
  const { isAuthenticated, isRestoringSession, kycStatus } = useAuthStore();
  const {
    checkAll,
    requestPermission,
    setPermissionDecision,
    openSettings,
    completeDeviceSetup,
    areAllPermissionsGranted,
    isPermissionGranted,
    permissionDecisions,
  } = usePermissionStore();

  const [isProcessing, setIsProcessing] = useState(false);
  const [settingsPromptStep, setSettingsPromptStep] = useState<PermissionStep | null>(null);

  useEffect(() => {
    checkAll().catch(() => {});
  }, [checkAll]);

  // Find the first permission step that has not been granted or declined yet
  const currentStep = useMemo(() => {
    return ALL_PERMISSION_STEPS.find(
      (step) =>
        !isPermissionGranted(step.key) &&
        permissionDecisions[step.key] !== 'denied',
    );
  }, [permissionDecisions, isPermissionGranted]);

  // If driver is not authenticated, session is restoring, or KYC is not approved, do not show modal
  if (!isAuthenticated || isRestoringSession || kycStatus !== 'APPROVED') {
    return null;
  }

  // If every step has been decided and no inline settings prompt is open, render nothing
  if (!settingsPromptStep && !currentStep) {
    return null;
  }

  const activeStep = settingsPromptStep || currentStep!;

  const finalizeIfDone = (updatedKey: PermissionKey) => {
    const remaining = ALL_PERMISSION_STEPS.filter(
      (s) =>
        s.key !== updatedKey &&
        !isPermissionGranted(s.key) &&
        permissionDecisions[s.key] !== 'denied',
    );
    if (remaining.length === 0 && areAllPermissionsGranted()) {
      completeDeviceSetup();
    }
  };

  const handleAllow = async () => {
    if (isProcessing || !activeStep) return;
    setIsProcessing(true);
    try {
      const osStatus = await requestPermission(activeStep.key).catch(() => 'denied' as const);
      if (
        Platform.OS === 'android' &&
        (osStatus === 'denied' || osStatus === 'never_ask_again')
      ) {
        setPermissionDecision(activeStep.key, 'denied');
        setSettingsPromptStep(activeStep);
        return;
      }

      if (osStatus === 'denied' || osStatus === 'never_ask_again') {
        setPermissionDecision(activeStep.key, 'denied');
      } else {
        setPermissionDecision(activeStep.key, 'granted');
      }
      setSettingsPromptStep(null);
      finalizeIfDone(activeStep.key);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDecline = () => {
    if (!activeStep || isProcessing) return;
    // Record denial gracefully without closing or exiting the app
    setPermissionDecision(activeStep.key, 'denied');
    setSettingsPromptStep(null);
  };

  const handleOpenSettings = async () => {
    await openSettings().catch(() => false);
  };

  const handleContinueAfterDenial = () => {
    setSettingsPromptStep(null);
  };

  return (
    <View style={modalStyles.overlayContainer} pointerEvents="auto">
      {/* Dimmed backdrop overlay directly over the live Homepage */}
      <View style={modalStyles.backdropOverlay} />

      {/* Centered Dialog */}
      <View style={modalStyles.centerContainer}>
        <View style={modalStyles.dialogCard}>
          <View style={modalStyles.cardBody}>
            {/* Centered Brand Icon */}
            <View style={modalStyles.iconCircle}>
              <KudiIcon
                name={activeStep.iconName}
                size={26}
                color={colors.primary}
              />
            </View>

            {/* Honest Explanatory Header */}
            <Text style={modalStyles.dialogTitle}>
              {settingsPromptStep
                ? `${activeStep.dialogTitle} Not Granted`
                : activeStep.dialogTitle}
            </Text>

            {/* Rationale or Contextual Settings Prompt */}
            {settingsPromptStep ? (
              <Text style={modalStyles.dialogDescription}>
                You can continue using Affordz Driver now. Features that depend on{' '}
                {activeStep.dialogTitle.toLowerCase()} are paused until you enable permission in
                device Settings.
              </Text>
            ) : (
              <>
                <Text style={modalStyles.dialogDescription}>
                  {activeStep.description}
                </Text>

                {activeStep.isProminentDisclosure && activeStep.disclosureDetails ? (
                  <View style={modalStyles.disclosureBox}>
                    {activeStep.disclosureDetails.map((line, index) => (
                      <Text key={index} style={modalStyles.disclosureItem}>
                        • {line}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </>
            )}

            {/* Context Pill */}
            <View style={modalStyles.tagPill}>
              <Text style={modalStyles.tagPillText}>
                {activeStep.essentialTag}
              </Text>
            </View>
          </View>

          {/* Horizontal Divider */}
          <View style={modalStyles.dividerHorizontal} />

          {/* Split Action Buttons */}
          {settingsPromptStep ? (
            <View style={modalStyles.actionRow}>
              <TouchableOpacity
                style={modalStyles.actionBtn}
                onPress={handleContinueAfterDenial}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Continue"
              >
                <Text
                  numberOfLines={1}
                  style={[
                    modalStyles.denyText,
                    Platform.OS === 'web' && ({ userSelect: 'none' } as any),
                  ]}
                >
                  Continue
                </Text>
              </TouchableOpacity>

              <View style={modalStyles.dividerVertical} />

              <TouchableOpacity
                style={modalStyles.actionBtn}
                onPress={handleOpenSettings}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Open Settings"
              >
                <Text
                  numberOfLines={1}
                  style={[
                    modalStyles.allowText,
                    Platform.OS === 'web' && ({ userSelect: 'none' } as any),
                  ]}
                >
                  Open Settings
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={modalStyles.actionRow}>
              <TouchableOpacity
                style={modalStyles.actionBtn}
                onPress={handleDecline}
                activeOpacity={0.7}
                disabled={isProcessing}
                accessibilityRole="button"
                accessibilityLabel={activeStep.declineLabel || 'Not Now'}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    modalStyles.denyText,
                    Platform.OS === 'web' && ({ userSelect: 'none' } as any),
                  ]}
                >
                  {activeStep.declineLabel || 'Not Now'}
                </Text>
              </TouchableOpacity>

              <View style={modalStyles.dividerVertical} />

              <TouchableOpacity
                style={modalStyles.actionBtn}
                onPress={handleAllow}
                activeOpacity={0.7}
                disabled={isProcessing}
                accessibilityRole="button"
                accessibilityLabel={activeStep.allowLabel || 'Allow'}
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text
                    numberOfLines={1}
                    style={[
                      modalStyles.allowText,
                      Platform.OS === 'web' && ({ userSelect: 'none' } as any),
                    ]}
                  >
                    {activeStep.allowLabel || 'Allow'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const modalStyles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  centerContainer: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 100000,
  },
  dialogCard: {
    width: '90%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 26,
  },
  cardBody: {
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: 'center',
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFF0E8',
    borderWidth: 1,
    borderColor: '#FFE2D4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  dialogTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 8,
  },
  dialogDescription: {
    fontSize: 13,
    fontWeight: '400',
    color: '#6B6667',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 10,
  },
  disclosureBox: {
    width: '100%',
    backgroundColor: '#FFF7F2',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 4,
  },
  disclosureItem: {
    fontSize: 12,
    lineHeight: 17,
    color: '#7C2D12',
    fontWeight: '500',
  },
  tagPill: {
    backgroundColor: '#F7F7F5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EAE7E1',
  },
  tagPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A8580',
  },
  dividerHorizontal: {
    height: 1,
    backgroundColor: '#EFECE8',
    width: '100%',
  },
  actionRow: {
    flexDirection: 'row',
    height: 54,
    alignItems: 'stretch',
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  dividerVertical: {
    width: 1,
    backgroundColor: '#EFECE8',
    height: '100%',
  },
  denyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6B6667',
    textAlign: 'center',
    flexShrink: 0,
  },
  allowText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FF5A1F',
    textAlign: 'center',
    flexShrink: 0,
  },
});
