import { request } from './client';

export interface DriverBanner {
  id: string;
  targetApp?: 'CUSTOMER' | 'DRIVER';
  placement: string;
  tag?: string | null;
  title1: string;
  title2?: string | null;
  discountText?: string | null;
  imageUrl: string;
  mobileImageUrl?: string | null;
  targetGender?: string;
  actionType?: string;
  actionValue?: string | null;
  displayOrder: number;
}

export const bannersApi = {
  getDriverBanners: async (): Promise<DriverBanner[]> => {
    const res = await request<{ success?: boolean; data?: DriverBanner[] }>(
      '/home/driver-banners',
      { method: 'GET' }
    );
    return Array.isArray(res?.data) ? res.data : [];
  },
};
