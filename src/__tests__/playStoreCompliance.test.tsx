import React from 'react';
import { BackHandler, Linking, Platform, Text, TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import {
  ALL_PERMISSION_STEPS,
  DevicePermissionModal,
} from '../features/permissions/DevicePermissionModal';
import { AboutSubview } from '../features/profile/subviews/LegalAndAppSubviews';
import { profileApi } from '../api/profileApi';
import { resetAuthClientState, setAuthToken } from '../api/client';
import { driverSocket } from '../services/driverSocket';
import { firebaseAuthService } from '../services/firebaseAuth';
import { locationTrackingService } from '../services/locationTrackingService';
import { notificationService } from '../services/notificationService';
import { useAuthStore } from '../store/useAuthStore';
import { useDriverStore } from '../store/useDriverStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useOrderStore } from '../store/useOrderStore';
import { usePermissionStore } from '../store/usePermissionStore';

function collectText(tree: renderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Infinity)
    .filter((v) => v !== null && v !== undefined)
    .join(' ');
}

function findButtonByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root.findAllByType(TouchableOpacity).find((btn) => {
    const a11y = btn.props.accessibilityLabel;
    if (a11y === label) {
      return true;
    }
    const text = btn
      .findAllByType(Text)
      .map((t) => t.props.children)
      .flat(Infinity)
      .join(' ');
    return text.includes(label);
  });
}

describe('Phase 3 Driver Play Store Compliance', () => {
  const originalPlatformOs = Platform.OS;
  const originalFetch = globalThis.fetch;
  const originalDeleteAccount = useAuthStore.getState().deleteAccount;
  const mountedTrees: renderer.ReactTestRenderer[] = [];

  beforeEach(() => {
    jest.restoreAllMocks();
    (Platform as any).OS = originalPlatformOs;
    usePermissionStore.getState().resetDeviceSetup();
    resetAuthClientState();
    setAuthToken(null);
    useAuthStore.setState({
      isAuthenticated: false,
      driverId: null,
      phoneNumber: null,
      kycStatus: null,
      token: null,
      authMode: null,
      isLoading: false,
      error: null,
      hasSeenKycApproved: false,
      deleteAccount: originalDeleteAccount,
    });
  });

  afterEach(() => {
    while (mountedTrees.length > 0) {
      const t = mountedTrees.pop();
      try {
        act(() => {
          t?.unmount();
        });
      } catch {}
    }
    (Platform as any).OS = originalPlatformOs;
    globalThis.fetch = originalFetch;
  });

  describe('DevicePermissionModal UX & Prominent Disclosure', () => {
    it('uses honest explanatory titles and includes explicit backgroundLocation disclosure copy', () => {
      for (const step of ALL_PERMISSION_STEPS) {
        expect(step.dialogTitle).not.toMatch(/^Allow\s+"?KudiCart"?/i);
      }
      const bgStep = ALL_PERMISSION_STEPS.find((s) => s.key === 'backgroundLocation');
      expect(bgStep).toBeDefined();
      expect(bgStep?.isProminentDisclosure).toBe(true);
      expect(bgStep?.description).toContain('PICKED_UP to OUT_FOR_DELIVERY');
      expect(bgStep?.description).toContain('stops automatically');
    });

    it('never calls BackHandler.exitApp on deny and gates backgroundLocation behind prominent disclosure', async () => {
      const exitSpy = jest.fn();
      (BackHandler as any).exitApp = exitSpy;

      jest.spyOn(usePermissionStore.getState(), 'checkAll').mockResolvedValue(undefined);
      const requestSpy = jest
        .spyOn(usePermissionStore.getState(), 'requestPermission')
        .mockResolvedValue('granted');

      useAuthStore.setState({
        isAuthenticated: true,
        kycStatus: 'APPROVED',
      });

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<DevicePermissionModal />);
      });
      mountedTrees.push(tree);

      // Step 1: foreground location -> user declines ("Not Now")
      expect(collectText(tree)).toContain('Location Access for Deliveries');
      const notNowBtn = findButtonByLabel(tree, 'Not Now');
      expect(notNowBtn).toBeDefined();
      await act(async () => {
        notNowBtn!.props.onPress();
      });

      expect(exitSpy).not.toHaveBeenCalled();
      expect(usePermissionStore.getState().permissionDecisions.location).toBe('denied');

      // Step 2: Background Location Prominent Disclosure must appear BEFORE any OS request
      expect(requestSpy).not.toHaveBeenCalledWith('backgroundLocation');
      const disclosureText = collectText(tree);
      expect(disclosureText).toContain('Background Location Disclosure');
      expect(disclosureText).toContain('Background GPS location coordinates');
      expect(disclosureText).toContain('PICKED_UP');
      expect(disclosureText).toContain('OUT_FOR_DELIVERY');
      expect(disclosureText).toContain('DELIVERED, CANCELLED, or FAILED');

      // Declining prominent disclosure must NOT invoke OS background location request or exit app
      const declineBgBtn = findButtonByLabel(tree, 'Decline');
      expect(declineBgBtn).toBeDefined();
      await act(async () => {
        declineBgBtn!.props.onPress();
      });
      expect(requestSpy).not.toHaveBeenCalledWith('backgroundLocation');
      expect(exitSpy).not.toHaveBeenCalled();
      expect(usePermissionStore.getState().permissionDecisions.backgroundLocation).toBe('denied');

      // Remaining steps can be declined/accepted without exiting app
      for (const label of ['Not Now', 'Not Now', 'Not Now']) {
        const btn = findButtonByLabel(tree, label);
        expect(btn).toBeDefined();
        await act(async () => {
          btn!.props.onPress();
        });
      }

      expect(exitSpy).not.toHaveBeenCalled();
      expect(tree.toJSON()).toBeNull();
    });

    it('requests backgroundLocation only after user taps Continue, and shows inline Settings prompt on Android OS denial', async () => {
      (Platform as any).OS = 'android';
      jest.spyOn(usePermissionStore.getState(), 'checkAll').mockResolvedValue(undefined);
      const openSettingsSpy = jest
        .spyOn(usePermissionStore.getState(), 'openSettings')
        .mockResolvedValue(true);

      // Mark non-background steps granted so prominent disclosure is shown immediately
      usePermissionStore.getState().setPermissionDecision('location', 'granted');
      usePermissionStore.getState().setPermissionDecision('camera', 'granted');
      usePermissionStore.getState().setPermissionDecision('notifications', 'granted');
      usePermissionStore.getState().setPermissionDecision('phoneDialer', 'granted');

      const requestSpy = jest
        .spyOn(usePermissionStore.getState(), 'requestPermission')
        .mockResolvedValueOnce('denied');

      useAuthStore.setState({
        isAuthenticated: true,
        kycStatus: 'APPROVED',
      });

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<DevicePermissionModal />);
      });
      mountedTrees.push(tree);

      expect(collectText(tree)).toContain('Background Location Disclosure');
      expect(requestSpy).not.toHaveBeenCalled();

      const continueBtn = findButtonByLabel(tree, 'Continue');
      expect(continueBtn).toBeDefined();
      await act(async () => {
        await continueBtn!.props.onPress();
      });

      expect(requestSpy).toHaveBeenCalledWith('backgroundLocation');
      expect(usePermissionStore.getState().permissionDecisions.backgroundLocation).toBe('denied');

      // Shows inline Settings prompt rather than exiting the app
      const settingsText = collectText(tree);
      expect(settingsText).toContain('Not Granted');
      const openSettingsBtn = findButtonByLabel(tree, 'Open Settings');
      expect(openSettingsBtn).toBeDefined();
      await act(async () => {
        await openSettingsBtn!.props.onPress();
      });
      expect(openSettingsSpy).toHaveBeenCalled();

      // Clicking Continue closes the modal cleanly
      const dismissBtn = findButtonByLabel(tree, 'Continue');
      expect(dismissBtn).toBeDefined();
      await act(async () => {
        dismissBtn!.props.onPress();
      });
      expect(tree.toJSON()).toBeNull();
    });
  });

  describe('Driver Account Deletion & Legal Links', () => {
    it('profileApi.deleteAccount sends DELETE /api/v1/driver/profile/me', async () => {
      setAuthToken('jwt-driver-del');
      const fetchMock = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ success: true, message: 'Deleted' }),
      });
      globalThis.fetch = fetchMock as any;

      const res = await profileApi.deleteAccount();
      expect(res.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toContain('/api/v1/driver/profile/me');
      expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
    });

    it('useAuthStore.deleteAccount clears session, stops tracking, and resets stores on success', async () => {
      setAuthToken('jwt-driver-1');
      useAuthStore.setState({
        isAuthenticated: true,
        driverId: 'drv-1',
        phoneNumber: '+919876543210',
        kycStatus: 'APPROVED',
        token: 'jwt-driver-1',
        hasSeenKycApproved: true,
      });
      useDriverStore.setState({ isOnline: true });
      useNotificationStore.setState({
        notifications: [
          {
            id: 'n1',
            category: 'ORDER',
            title: 'Test',
            body: 'Order',
            timestamp: 'now',
            read: false,
          },
        ],
      });

      const deleteSpy = jest
        .spyOn(profileApi, 'deleteAccount')
        .mockResolvedValueOnce({ success: true });
      const stopTrackingSpy = jest
        .spyOn(locationTrackingService, 'stopTracking')
        .mockImplementation(() => {});
      jest.spyOn(notificationService, 'unregisterDeviceToken').mockResolvedValue(true);
      jest.spyOn(notificationService, 'teardownListeners').mockImplementation(() => {});
      const fbSignOutSpy = jest
        .spyOn(firebaseAuthService, 'signOut')
        .mockResolvedValue(undefined);
      const socketDisconnectSpy = jest
        .spyOn(driverSocket, 'disconnect')
        .mockImplementation(() => {});

      await useAuthStore.getState().deleteAccount();

      expect(deleteSpy).toHaveBeenCalledTimes(1);
      expect(stopTrackingSpy).toHaveBeenCalled();
      expect(fbSignOutSpy).toHaveBeenCalledTimes(1);
      expect(socketDisconnectSpy).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().token).toBeNull();
      expect(useAuthStore.getState().driverId).toBeNull();
      expect(useAuthStore.getState().kycStatus).toBeNull();
      expect(useDriverStore.getState().isOnline).toBe(false);
      expect(useOrderStore.getState().activeOrders).toHaveLength(0);
      expect(useNotificationStore.getState().notifications).toHaveLength(0);
    });

    it('useAuthStore.deleteAccount preserves session and surfaces error if backend rejects', async () => {
      useAuthStore.setState({
        isAuthenticated: true,
        driverId: 'drv-1',
        kycStatus: 'APPROVED',
        token: 'jwt-driver-1',
      });

      jest
        .spyOn(profileApi, 'deleteAccount')
        .mockRejectedValueOnce(new Error('Complete active deliveries before deleting account.'));

      await expect(useAuthStore.getState().deleteAccount()).rejects.toThrow(
        /Complete active deliveries/i,
      );
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().isLoading).toBe(false);
      expect(useAuthStore.getState().error).toContain('Complete active deliveries');
    });

    it('AboutSubview opens hosted legal URLs and invokes deleteAccount upon confirmation', async () => {
      const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
      const deleteAccountSpy = jest.fn().mockResolvedValue(undefined);
      useAuthStore.setState({
        isAuthenticated: true,
        deleteAccount: deleteAccountSpy,
      } as any);

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<AboutSubview navigation={{ navigate: jest.fn() }} />);
      });
      mountedTrees.push(tree);

      const privacyLink = findButtonByLabel(tree, 'Open Online Privacy Policy');
      const deleteGuideLink = findButtonByLabel(tree, 'Open Web Account Deletion Guide');
      expect(privacyLink).toBeDefined();
      expect(deleteGuideLink).toBeDefined();

      await act(async () => {
        await privacyLink!.props.onPress();
        await deleteGuideLink!.props.onPress();
      });

      expect(openUrlSpy).toHaveBeenCalledWith('https://affordz.com/privacy-policy');
      expect(openUrlSpy).toHaveBeenCalledWith('https://affordz.com/delete-account');

      const deleteBtn = findButtonByLabel(tree, 'Delete Partner Account');
      expect(deleteBtn).toBeDefined();
      await act(async () => {
        deleteBtn!.props.onPress();
      });

      const confirmBtn = findButtonByLabel(tree, 'Confirm Delete Partner Account');
      expect(confirmBtn).toBeDefined();
      await act(async () => {
        await confirmBtn!.props.onPress();
      });

      expect(deleteAccountSpy).toHaveBeenCalledTimes(1);
    });
  });
});
