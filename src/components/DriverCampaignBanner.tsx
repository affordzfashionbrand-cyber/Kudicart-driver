import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
} from 'react-native';
import { bannersApi, type DriverBanner } from '../api/bannersApi';

interface DriverCampaignBannerProps {
  navigation?: any;
}

export const DriverCampaignBanner: React.FC<DriverCampaignBannerProps> = ({ navigation }) => {
  const [banners, setBanners] = useState<DriverBanner[]>([]);

  useEffect(() => {
    let active = true;
    bannersApi
      .getDriverBanners()
      .then((items) => {
        if (active && Array.isArray(items)) {
          setBanners(items);
        }
      })
      .catch(() => {
        // Non-blocking promotional carousel
      });
    return () => {
      active = false;
    };
  }, []);

  if (banners.length === 0) return null;

  const handlePressBanner = (banner: DriverBanner) => {
    if (banner.actionType === 'EXTERNAL_URL' && banner.actionValue) {
      void Linking.openURL(banner.actionValue).catch(() => {});
      return;
    }
    if (banner.actionType === 'SEARCH_QUERY' && banner.actionValue && navigation?.navigate) {
      navigation.navigate(banner.actionValue);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {banners.map((banner) => (
          <TouchableOpacity
            key={banner.id}
            activeOpacity={0.9}
            onPress={() => handlePressBanner(banner)}
            style={styles.card}
          >
            <Image
              source={{ uri: banner.mobileImageUrl || banner.imageUrl }}
              style={styles.image}
              resizeMode="cover"
            />
            <View style={styles.overlay}>
              {banner.tag ? <Text style={styles.tag}>{banner.tag}</Text> : null}
              <Text style={styles.title} numberOfLines={2}>
                {banner.title1} {banner.title2 || ''}
              </Text>
              {banner.discountText ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{banner.discountText}</Text>
                </View>
              ) : null}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  card: {
    width: 300,
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#1E1D1C',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
    padding: 14,
    justifyContent: 'flex-end',
  },
  tag: {
    color: '#FFD180',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  badge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#FF5A1F',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
});
