import type {
  AdminBookingItem,
  AdminStats,
  ApiSuccessResponse,
  BookingItem,
  BookingStatus,
  PaginationMeta,
} from '../types/api';
import { apiClient } from './apiClient';

export interface PaginatedBookingsResult<T = BookingItem> {
  items: T[];
  meta: PaginationMeta;
}

export const bookingsApi = {
  async book(eventId: string, tickets: number): Promise<BookingItem> {
    const res = await apiClient.post<ApiSuccessResponse<BookingItem>>(`/events/${eventId}/book`, {
      tickets,
    });
    return res.data.data;
  },

  async listMine(
    status?: BookingStatus,
    page = 1,
    limit = 12,
  ): Promise<PaginatedBookingsResult> {
    const res = await apiClient.get<ApiSuccessResponse<BookingItem[]>>('/bookings/me', {
      params: { ...(status ? { status } : {}), page, limit },
    });
    return {
      items: res.data.data,
      meta: res.data.meta ?? { page, limit, total: res.data.data.length, totalPages: 1 },
    };
  },

  async cancel(bookingId: string): Promise<BookingItem> {
    const res = await apiClient.post<ApiSuccessResponse<BookingItem>>(
      `/bookings/${bookingId}/cancel`,
    );
    return res.data.data;
  },
};

export const adminApi = {
  async getStats(): Promise<AdminStats> {
    const res = await apiClient.get<ApiSuccessResponse<AdminStats>>('/admin/stats');
    return res.data.data;
  },

  async listBookings(
    filters: { status?: BookingStatus; eventId?: string; page?: number; limit?: number } = {},
  ): Promise<PaginatedBookingsResult<AdminBookingItem>> {
    const res = await apiClient.get<ApiSuccessResponse<AdminBookingItem[]>>('/admin/bookings', {
      params: {
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.eventId ? { eventId: filters.eventId } : {}),
        page: filters.page ?? 1,
        limit: filters.limit ?? 12,
      },
    });
    return {
      items: res.data.data,
      meta: res.data.meta ?? {
        page: filters.page ?? 1,
        limit: filters.limit ?? 12,
        total: res.data.data.length,
        totalPages: 1,
      },
    };
  },
};
