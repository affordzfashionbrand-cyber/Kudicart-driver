import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { authApi, profileApi } from '../api';
import { getAuthToken, setAuthToken } from '../api/client';
import { queryClient } from '../lib/queryClient';
import { driverSocket } from '../services/driverSocket';
import { firebaseAuthService } from '../services/firebaseAuth';
import { locationTrackingService } from '../services/locationTrackingService';
import { notificationService } from '../services/notificationService';
import { useAuthStore } from '../store/useAuthStore';
import { useDriverStore } from '../store/useDriverStore';
import { useLocationStore } from '../store/useLocationStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useOrderStore } from '../store/useOrderStore';
import { ProfileScreen } from '../features/profile/ProfileScreen';

jest.mock('../components/ScreenContainer', () => {
  const ReactActual = require('react');
  return {
    ScreenContainer: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement('View', null, children),
  };
});

jest.mock('../components/KudiIcon', () => {
  const ReactActual = require('react');
  return {
    KudiIcon: ({ name }: { name: string }) => ReactActual.createElement('Text', null, name),
  };
});

jest.mock('react-native', () => {
  const ReactActual = require('react');
  const makeComp = (name: string) =>
    ({ children, ...props }: any) =>
      ReactActual.createElement(name, props, children);

  return {
    Platform: { OS: 'web', select: (obj: any) => obj.web ?? obj.default },
    NativeModules: {},
    StyleSheet: {
      create: (styles: any) => styles,
      flatten: (style: any) => style,
      absoluteFillObject: {},
    },
    View: makeComp('View'),
    Text: makeComp('Text'),
    ScrollView: makeComp('ScrollView'),
    TouchableOpacity: makeComp('TouchableOpacity'),
    Pressable: makeComp('Pressable'),
    ActivityIndicator: makeComp('ActivityIndicator'),
    Modal: ({ visible, children, ...props }: any) =>
      visible ? ReactActual.createElement('Modal', { ...props, visible }, children) : null,
    Linking: { openURL: jest.fn().mockResolvedValue(undefined) },
    AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
    Keyboard: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
    Animated: {
      Value: jest.fn(() => ({ setValue: jest.fn(), stopAnimation: jest.fn() })),
      timing: jest.fn(() => ({ start: jest.fn((cb) => cb?.()) })),
      parallel: jest.fn(() => ({ start: jest.fn((cb) => cb?.()) })),
    },
    Easing: { out: jest.fn(), in: jest.fn(), cubic: jest.fn() },
  };
});

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

describe('Driver Profile Logout Flow', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    (globalThis as any).localStorage = createMemoryStorage();

    jest.spyOn(profileApi, 'getAppVersionStatus').mockResolvedValue({
      updateAvailable: false,
      currentVersion: '1.0.0',
      latestVersion: '1.0.0',
      minSupportedVersion: '1.0.0',
      forceUpdate: false,
      updateUrl: null,
      releaseNotes: null,
    });
    jest.spyOn(useDriverStore.getState(), 'fetchProfileAsync').mockResolvedValue();
    jest.spyOn(notificationService, 'unregisterDeviceToken').mockResolvedValue(true);
    jest.spyOn(notificationService, 'teardownListeners').mockImplementation(() => {});
    jest.spyOn(locationTrackingService, 'stopTracking').mockImplementation(() => {});
    jest.spyOn(driverSocket, 'disconnect').mockImplementation(() => {});
    jest.spyOn(firebaseAuthService, 'signOut').mockResolvedValue();
  });

  test('ProfileScreen opens cross-platform confirmation modal and executes logout on confirm', async () => {
    const logoutMock = jest.fn().mockResolvedValue(undefined);
    const originalLogout = useAuthStore.getState().logout;
    useAuthStore.setState({ logout: logoutMock });
    useDriverStore.setState({
      profile: {
        ...useDriverStore.getState().profile,
        id: 'drv-1',
        fullName: 'Aman Driver',
        name: 'Aman',
        workPreference: 'FULL_TIME',
      },
    });

    let renderer: TestRenderer.ReactTestRenderer | null = null;
    try {
      await act(async () => {
        renderer = TestRenderer.create(<ProfileScreen navigation={{ navigate: jest.fn() }} />);
      });

      const logoutButton = renderer!.root.findByProps({ testID: 'profile-logout-btn' });
      expect(renderer!.root.findAllByProps({ testID: 'logout-confirm-btn' })).toHaveLength(0);

      await act(async () => {
        logoutButton.props.onPress();
      });

      // Confirmation modal should appear without relying on React Native Web Alert.alert (a no-op)
      const cancelBtn = renderer!.root.findByProps({ testID: 'logout-cancel-btn' });
      const confirmBtn = renderer!.root.findByProps({ testID: 'logout-confirm-btn' });
      expect(confirmBtn).toBeDefined();

      // Cancelling dismisses modal without logging out
      await act(async () => {
        cancelBtn.props.onPress();
      });
      expect(logoutMock).not.toHaveBeenCalled();
      expect(renderer!.root.findAllByProps({ testID: 'logout-confirm-btn' })).toHaveLength(0);

      // Re-open and confirm
      await act(async () => {
        renderer!.root.findByProps({ testID: 'profile-logout-btn' }).props.onPress();
      });
      await act(async () => {
        await renderer!.root.findByProps({ testID: 'logout-confirm-btn' }).props.onPress();
      });

      expect(logoutMock).toHaveBeenCalledTimes(1);
    } finally {
      if (renderer) {
        await act(async () => {
          renderer!.unmount();
        });
      }
      useAuthStore.setState({ logout: originalLogout });
    }
  });

  test('useAuthStore.logout clears session, cache, and location state, deduplicates concurrent calls, and preserves approval seen flag', async () => {
    setAuthToken('jwt-active');
    localStorage.setItem('kudicart_driver_kyc_approved_seen_drv-77', 'true');
    queryClient.setQueryData(['driver-orders'], [{ id: 'ord-1' }]);

    useAuthStore.setState({
      isAuthenticated: true,
      driverId: 'drv-77',
      phoneNumber: '+91 99999 88888',
      kycStatus: 'APPROVED',
      token: 'jwt-active',
      authMode: 'firebase',
      hasSeenKycApproved: true,
    });
    useDriverStore.setState({ isOnline: true });
    useLocationStore.setState({
      gpsState: 'READY',
      coords: { latitude: 17.44, longitude: 78.39, accuracy: 10, timestamp: Date.now() },
    });
    useNotificationStore.setState({
      notifications: [
        {
          id: 'notif-1',
          category: 'ORDER',
          title: 'Test',
          body: 'Body',
          timestamp: 'now',
          read: false,
        },
      ],
    });
    useOrderStore.setState({ activeOrders: [{ id: 'ord-1' } as any] });

    const apiLogoutSpy = jest
      .spyOn(authApi, 'logout')
      .mockResolvedValue({ success: true, message: 'Logged out' });

    await Promise.all([useAuthStore.getState().logout(), useAuthStore.getState().logout()]);

    expect(apiLogoutSpy).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().driverId).toBeNull();
    expect(useAuthStore.getState().kycStatus).toBeNull();
    expect(useAuthStore.getState().authMode).toBeNull();
    expect(getAuthToken()).toBeNull();
    expect(localStorage.getItem('kudicart_driver_token')).toBeNull();
    expect(localStorage.getItem('kudicart_driver_kyc_approved_seen_drv-77')).toBe('true');
    expect(useDriverStore.getState().isOnline).toBe(false);
    expect(useOrderStore.getState().activeOrders).toHaveLength(0);
    expect(useNotificationStore.getState().notifications).toHaveLength(0);
    expect(useLocationStore.getState().gpsState).toBe('IDLE');
    expect(queryClient.getQueryData(['driver-orders'])).toBeUndefined();
  });

  test('useAuthStore.logout completes within timeout even when server logout hangs', async () => {
    setAuthToken('jwt-slow');
    useAuthStore.setState({
      isAuthenticated: true,
      driverId: 'drv-slow',
      kycStatus: 'APPROVED',
      token: 'jwt-slow',
    });

    jest.spyOn(authApi, 'logout').mockImplementation(() => new Promise(() => {}));

    const start = Date.now();
    await useAuthStore.getState().logout();
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(3500);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(getAuthToken()).toBeNull();
  });
});
