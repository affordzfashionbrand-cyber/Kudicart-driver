package com.kudicartdriverapp.services;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import com.kudicartdriverapp.MainActivity;
import com.kudicartdriverapp.R;

/**
 * Affordz Driver - Production Location Foreground Service
 * Compliant with Android 10+ background location rules and Android 14+ foreground service types.
 * Maintains persistent system notification during active delivery tracking.
 */
public class LocationForegroundService extends Service implements LocationListener {

    public static final String ACTION_START_SERVICE = "com.kudicartdriverapp.action.START_TRACKING";
    public static final String ACTION_STOP_SERVICE = "com.kudicartdriverapp.action.STOP_TRACKING";
    public static final String CHANNEL_ID = "kudicart_delivery_tracking_channel";
    public static final int NOTIFICATION_ID = 4091;

    private LocationManager locationManager;
    private boolean isTracking = false;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (ACTION_STOP_SERVICE.equals(action)) {
                stopLocationTracking();
                stopForeground(true);
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        startForegroundServiceWithNotification();
        startLocationTracking();

        return START_STICKY;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Affordz Driver Active Delivery Tracking",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Persistent status indicator for Affordz Driver active delivery tracking");
            channel.setShowBadge(false);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private void startForegroundServiceWithNotification() {
        Intent notificationIntent = new Intent(this, MainActivity.class);
        notificationIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, notificationIntent, flags);

        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Affordz Driver Delivery Tracking Active")
            .setContentText("Transmitting GPS coordinates for your active customer delivery")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void startLocationTracking() {
        if (isTracking) return;

        boolean hasFine = ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;

        if (!hasFine && !hasCoarse) {
            // Cannot track without location permission
            return;
        }

        try {
            if (locationManager != null) {
                // Request location updates every 5 seconds or 5 meters
                if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 5000, 5, this);
                } else if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 5000, 5, this);
                }
                isTracking = true;
            }
        } catch (SecurityException ignored) {
            // Handled gracefully
        }
    }

    private void stopLocationTracking() {
        if (!isTracking) return;
        try {
            if (locationManager != null) {
                locationManager.removeUpdates(this);
            }
        } catch (SecurityException ignored) {
        }
        isTracking = false;
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location == null) {
            return;
        }
        try {
            android.content.Intent broadcast = new android.content.Intent("com.kudicartdriverapp.LOCATION_UPDATE");
            broadcast.setPackage(getPackageName());
            broadcast.putExtra("latitude", location.getLatitude());
            broadcast.putExtra("longitude", location.getLongitude());
            broadcast.putExtra("heading", location.hasBearing() ? (double) location.getBearing() : 0.0);
            broadcast.putExtra("speed", location.hasSpeed() ? (double) location.getSpeed() : 0.0);
            broadcast.putExtra("accuracy", location.hasAccuracy() ? (double) location.getAccuracy() : 0.0);
            broadcast.putExtra("timestamp", location.getTime());
            sendBroadcast(broadcast);

            android.app.Application app = getApplication();
            if (app instanceof com.facebook.react.ReactApplication) {
                com.facebook.react.ReactInstanceManager rim =
                        ((com.facebook.react.ReactApplication) app).getReactNativeHost().getReactInstanceManager();
                com.facebook.react.bridge.ReactContext reactContext = rim.getCurrentReactContext();
                if (reactContext != null && reactContext.hasActiveReactInstance()) {
                    com.facebook.react.bridge.WritableMap params = com.facebook.react.bridge.Arguments.createMap();
                    params.putDouble("latitude", location.getLatitude());
                    params.putDouble("longitude", location.getLongitude());
                    params.putDouble("heading", location.hasBearing() ? (double) location.getBearing() : 0.0);
                    params.putDouble("speed", location.hasSpeed() ? (double) location.getSpeed() : 0.0);
                    params.putDouble("accuracy", location.hasAccuracy() ? (double) location.getAccuracy() : 0.0);
                    params.putDouble("timestamp", (double) location.getTime());
                    reactContext
                            .getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                            .emit("KudiCartDriverLocationUpdate", params);
                }
            }
        } catch (Exception ignored) {
            // Guard against detached React Native catalyst instance during background execution
        }
    }

    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {}

    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {}

    @Override
    public void onDestroy() {
        stopLocationTracking();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
