import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../../theme/colors';
import { APP_NAME, APP_VERSION } from '../../../config/appInfo';
import { useDriverStore } from '../../../store/useDriverStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { toast } from '../../../store/useToastStore';
import { getFriendlyErrorMessage } from '../../../utils/errorHandling';
import { subviewStyles as styles } from './profileSubviews.styles';

const PRIVACY_POLICY_URL = 'https://affordz.com/privacy-policy';
const DELETE_ACCOUNT_URL = 'https://affordz.com/delete-account';

export const AcademySubview: React.FC = () => {
  return (
    <>
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Training & Safety Modules</Text>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>18-Min Express Safe Riding</Text>
            <Text style={styles.smallSubtext}>Traffic adherence and helmet protocols</Text>
          </View>
          <Text style={[styles.rowValue, { color: '#16805A' }]}>Completed</Text>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>Apparel Care &amp; Seal Integrity</Text>
            <Text style={styles.smallSubtext}>Garment bag handling &amp; barcode scan rules</Text>
          </View>
          <Text style={[styles.rowValue, { color: '#16805A' }]}>Completed</Text>
        </View>

        <View style={[styles.row, styles.rowLast]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>Try &amp; Buy Doorstep Etiquette</Text>
            <Text style={styles.smallSubtext}>10-min trial handover &amp; return verification</Text>
          </View>
          <Text style={[styles.rowValue, { color: colors.primary }]}>Required</Text>
        </View>
      </View>

      <View
        style={{
          backgroundColor: '#FFF7F2',
          borderWidth: 1,
          borderColor: '#FED7AA',
          borderRadius: 12,
          padding: 12,
        }}
      >
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#9A3412' }}>
          In-app training video modules are assigned during onboarding or via your hub trainer.
        </Text>
      </View>
    </>
  );
};

export interface CardSubviewProps {
  driverFullName: string;
  driverId: string;
  initials: string;
  hubName?: string;
  phone?: string;
}

export const CardSubview: React.FC<CardSubviewProps> = ({
  driverFullName,
  driverId,
  initials,
  hubName,
  phone,
}) => {
  const supportPhone = useDriverStore((s) => s.supportConfig?.phone);
  return (
    <>
      <View style={styles.digitalCardWrap}>
        <View style={styles.digitalCardHeader}>
          <Text style={styles.digitalCardBrand}>AFFORDZ PARTNER</Text>
          <View style={styles.digitalCardDot} />
        </View>

        <View style={styles.digitalCardBody}>
          <View style={styles.digitalCardAvatar}>
            <Text style={styles.digitalCardAvatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.digitalCardName}>{driverFullName}</Text>
            <Text style={styles.digitalCardId}>ID: {driverId || 'Pending'}</Text>
            <Text style={styles.digitalCardHub}>Hub: {hubName || 'Unassigned'}</Text>
          </View>
        </View>

        <View style={styles.digitalCardFooter}>
          <Text style={styles.digitalCardFootText}>
            Partner Contact: {phone || 'Not linked'}
            {supportPhone ? ` • Helpline: ${supportPhone}` : ''}
          </Text>
        </View>
      </View>

      <View
        style={{
          backgroundColor: '#EDFDF5',
          borderWidth: 1,
          borderColor: '#A7F3D0',
          borderRadius: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
          alignItems: 'center',
        }}
      >
        <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#16805A' }}>
          Verified Digital ID • Active for Hub Verification
        </Text>
      </View>
    </>
  );
};

export const AboutSubview: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openExternalLink = async (url: string, label: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      toast.error(`Unable to open ${label}.`, { dedupeKey: `legal-url-${label}` });
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      setConfirmingDelete(false);
    } catch (err: any) {
      setDeleteError(
        getFriendlyErrorMessage(
          err,
          'Unable to delete your partner account right now. Complete any active deliveries and try again.',
        ),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Application Details</Text>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>App Name</Text>
          <Text style={styles.rowValue}>{APP_NAME}</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>App Version</Text>
          <Text style={styles.rowValue}>v{APP_VERSION}</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Release Channel</Text>
          <Text style={styles.rowValue}>Production (Google Play)</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Partner Model</Text>
          <Text style={styles.rowValue}>19-Minute Quick Commerce</Text>
        </View>

        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation?.navigate?.('DevicePermissionSetup', { returnTo: 'Profile' })}
        >
          <Text style={styles.rowLabel}>Device & App Permissions</Text>
          <Text style={[styles.rowValue, { color: colors.primary }]}>Configure ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation?.navigate?.('TermsAndConditions')}
        >
          <Text style={styles.rowLabel}>Terms of Service</Text>
          <Text style={[styles.rowValue, { color: colors.primary }]}>View Agreement ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation?.navigate?.('PrivacyPolicy')}
        >
          <Text style={styles.rowLabel}>Privacy Policy (In-App)</Text>
          <Text style={[styles.rowValue, { color: colors.primary }]}>View Policy ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => void openExternalLink(PRIVACY_POLICY_URL, 'Privacy Policy')}
          accessibilityRole="link"
          accessibilityLabel="Open Online Privacy Policy"
        >
          <Text style={styles.rowLabel}>Online Privacy Policy</Text>
          <Text style={[styles.rowValue, { color: colors.primary }]}>affordz.com ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.row, styles.rowLast]}
          onPress={() => void openExternalLink(DELETE_ACCOUNT_URL, 'Account Deletion Portal')}
          accessibilityRole="link"
          accessibilityLabel="Open Web Account Deletion Guide"
        >
          <Text style={styles.rowLabel}>Web Account Deletion Guide</Text>
          <Text style={[styles.rowValue, { color: colors.primary }]}>affordz.com ›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Account Deletion</Text>
        <Text style={[styles.bodyText, { marginBottom: 12 }]}>
          Permanently delete your Affordz Driver partner account and anonymize your personal
          identity records. Active deliveries must be completed before deletion.
        </Text>

        {deleteError ? (
          <View
            style={{
              backgroundColor: '#FEF2F2',
              borderWidth: 1,
              borderColor: '#FECACA',
              borderRadius: 10,
              padding: 10,
              marginBottom: 12,
            }}
            accessibilityRole="alert"
          >
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#991B1B' }}>
              {deleteError}
            </Text>
          </View>
        ) : null}

        {confirmingDelete ? (
          <View
            style={{
              backgroundColor: '#FEF2F2',
              borderWidth: 1,
              borderColor: '#FCA5A5',
              borderRadius: 12,
              padding: 12,
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#991B1B' }}>
              Confirm permanent account deletion?
            </Text>
            <Text style={{ fontSize: 12, color: '#7F1D1D', lineHeight: 17 }}>
              Your profile, phone number, and active push tokens will be erased. Statutory tax
              and settlement records are retained as required by Indian law.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#D1D5DB',
                  backgroundColor: '#FFFFFF',
                  alignItems: 'center',
                }}
                onPress={() => {
                  setConfirmingDelete(false);
                  setDeleteError(null);
                }}
                disabled={isDeleting}
                accessibilityRole="button"
                accessibilityLabel="Cancel Account Deletion"
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: '#DC2626',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => void handleConfirmDeleteAccount()}
                disabled={isDeleting}
                accessibilityRole="button"
                accessibilityLabel="Confirm Delete Partner Account"
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
                    Confirm Delete
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.sosButton}
            onPress={() => {
              setDeleteError(null);
              setConfirmingDelete(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Delete Partner Account"
          >
            <Text style={styles.sosButtonText}>Delete Partner Account</Text>
          </TouchableOpacity>
        )}
      </View>
    </>
  );
};

export const DefaultFallbackSubview: React.FC = () => {
  return (
    <View style={styles.card}>
      <Text style={styles.bodyText}>Select a section from Profile to view details.</Text>
    </View>
  );
};
