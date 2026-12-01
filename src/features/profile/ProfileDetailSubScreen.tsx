import React, { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { colors } from '../../theme/colors';
import { useDriverStore } from '../../store/useDriverStore';
import { useOrderStore } from '../../store/useOrderStore';
import { KudiIcon } from '../../components/KudiIcon';
import { subviewStyles as styles } from './subviews/profileSubviews.styles';
import { StoreSubview } from './subviews/StoreSubview';
import { RateCardsSubview } from './subviews/RateCardsSubview';
import { SlotHistorySubview } from './subviews/SlotHistorySubview';
import { OrderHistorySubview } from './subviews/OrderHistorySubview';
import {
  DocumentsSubview,
  DocItem,
  maskDl,
  maskAadhaar,
  maskPan,
} from './subviews/DocumentsSubview';
import {
  StarSubview,
  AssetsSubview,
  EvMarketplaceSubview,
} from './subviews/EquipmentAndPerksSubviews';
import {
  HelpSubview,
  CashSubview,
  InsuranceSubview,
  LoanSubview,
  AcademySubview,
  CardSubview,
  AboutSubview,
  DefaultFallbackSubview,
} from './subviews/FinanceAndLegalSubviews';

export const ProfileDetailSubScreen = ({ navigation, route }: any) => {
  const screenId = route?.params?.id || 'store';
  const customTitle = route?.params?.title;

  const {
    profile,
    vehicle,
    kyc,
    documents,
    assignedStore,
    assignedHub,
    supportConfig,
    cashInHandCod,
    floatingCashLimit,
    fetchProfileAsync,
  } = useDriverStore();
  const { historicalOrders, fetchHistoricalOrdersAsync } = useOrderStore();

  useEffect(() => {
    if (screenId === 'orderHistory') {
      fetchHistoricalOrdersAsync?.();
    } else if (
      screenId === 'documents' ||
      screenId === 'store' ||
      screenId === 'driverDetails' ||
      screenId === 'help'
    ) {
      fetchProfileAsync?.();
    }
  }, [screenId, fetchHistoricalOrdersAsync, fetchProfileAsync]);

  const driverFullName = profile.fullName || profile.name || 'Delivery Partner';
  const nameParts = driverFullName.trim().split(' ');
  const firstName = nameParts[0] || 'Delivery';
  const lastName = nameParts.slice(1).join(' ') || 'Partner';
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();

  const documentsList: DocItem[] = [
    {
      id: 'dl',
      docType: 'drivingLicence',
      title: 'Driving Licence',
      rawNumber: profile.licenseNumber,
      maskedNumber: maskDl(profile.licenseNumber),
      status: (documents?.drivingLicence as any)?.status || kyc?.licenseStatus || '',
      description: 'Official driving permit required for operating commercial and delivery vehicles.',
      frontUrl: documents?.drivingLicence?.front?.uri || null,
      backUrl: documents?.drivingLicence?.back?.uri || null,
      mimeType: documents?.drivingLicence?.front?.type || documents?.drivingLicence?.back?.type,
    },
    {
      id: 'aadhaar',
      docType: 'aadhaar',
      title: 'Aadhaar Card',
      rawNumber: profile.aadhaarNumber,
      maskedNumber: maskAadhaar(profile.aadhaarNumber),
      status: (documents?.aadhaar as any)?.status || kyc?.aadhaarStatus || '',
      description: 'Government identification used for background verification and compliance.',
      frontUrl: documents?.aadhaar?.front?.uri || null,
      backUrl: documents?.aadhaar?.back?.uri || null,
      mimeType: documents?.aadhaar?.front?.type || documents?.aadhaar?.back?.type,
    },
    {
      id: 'pan',
      docType: 'pan',
      title: 'PAN Card',
      rawNumber: profile.panNumber,
      maskedNumber: maskPan(profile.panNumber),
      status: (documents?.pan as any)?.status || kyc?.panStatus || '',
      description: 'Permanent Account Number required for tax deduction and weekly payouts.',
      frontUrl: documents?.pan?.front?.uri || null,
      backUrl: documents?.pan?.back?.uri || null,
      mimeType: documents?.pan?.front?.type || documents?.pan?.back?.type,
    },
    {
      id: 'rc',
      docType: 'vehicleRc',
      title: 'Vehicle RC',
      rawNumber: vehicle.registrationNumber || vehicle.rcNumber || '',
      maskedNumber: vehicle.registrationNumber || vehicle.rcNumber || 'Not provided',
      status: (documents?.vehicleRc as any)?.status || vehicle.rcStatus || '',
      description: 'Vehicle registration certificate matching your active delivery vehicle.',
      frontUrl: documents?.vehicleRc?.front?.uri || null,
      backUrl: documents?.vehicleRc?.back?.uri || null,
      mimeType: documents?.vehicleRc?.front?.type || documents?.vehicleRc?.back?.type,
    },
  ];

  const getScreenTitle = () => {
    if (customTitle) return customTitle;
    switch (screenId) {
      case 'store':
        return 'Your Store';
      case 'rateCards':
        return 'My Rate Cards';
      case 'star':
        return 'Affordz Star';
      case 'assets':
        return 'Rider Assets';
      case 'shiftHistory':
        return 'Shift History';
      case 'slotHistory':
        return 'Slot History';
      case 'driverDetails':
        return 'Driver Details';
      case 'orderHistory':
        return 'Order History';
      case 'ev':
        return 'EV Marketplace';
      case 'help':
        return 'Help & Support';
      case 'cash':
        return 'Cash Balance';
      case 'insurance':
        return 'Insurance Card';
      case 'loan':
        return 'Partner Loans';
      case 'academy':
        return 'Affordz Academy';
      case 'language':
        return 'Change App Language';
      case 'card':
        return 'Affordz Card';
      case 'documents':
        return 'Documents & Verification';
      case 'about':
        return 'About Affordz Driver';
      default:
        return 'Details';
    }
  };

  const handleBack = () => {
    if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation?.navigate('MainApp');
    }
  };

  const renderContent = () => {
    switch (screenId) {
      case 'store':
        return (
          <StoreSubview
            assignedHub={assignedHub}
            assignedStore={assignedStore}
            supportPhone={supportConfig?.phone}
            navigation={navigation}
          />
        );
      case 'rateCards':
        return <RateCardsSubview />;
      case 'star':
        return (
          <StarSubview
            tier={profile.tier}
            rating={profile.rating}
            completedDeliveries={profile.completedDeliveries}
          />
        );
      case 'assets':
        return <AssetsSubview />;
      case 'shiftHistory':
      case 'slotHistory':
        return <SlotHistorySubview />;
      case 'orderHistory':
        return <OrderHistorySubview historicalOrders={historicalOrders} navigation={navigation} />;
      case 'ev':
        return <EvMarketplaceSubview />;
      case 'help':
        return <HelpSubview />;
      case 'cash':
        return (
          <CashSubview
            cashInHandCod={cashInHandCod}
            floatingCashLimit={floatingCashLimit}
            hubName={assignedHub?.name || assignedStore?.name}
          />
        );
      case 'insurance':
        return <InsuranceSubview />;
      case 'loan':
        return <LoanSubview />;
      case 'academy':
        return <AcademySubview />;
      case 'card':
        return (
          <CardSubview
            driverFullName={driverFullName}
            driverId={profile.id}
            initials={initials}
            hubName={assignedHub?.name || assignedStore?.name}
            phone={profile.phone}
          />
        );
      case 'documents':
        return <DocumentsSubview documentsList={documentsList} />;
      case 'about':
        return <AboutSubview navigation={navigation} />;
      default:
        return <DefaultFallbackSubview />;
    }
  };

  return (
    <ScreenContainer>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <KudiIcon name="arrow-left" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{getScreenTitle()}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </ScreenContainer>
  );
};
