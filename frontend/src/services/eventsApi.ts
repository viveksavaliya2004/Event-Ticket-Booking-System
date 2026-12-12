import type { ApiSuccessResponse, EventCategory, EventItem, PaginationMeta } from '../types/api';
import { apiClient } from './apiClient';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: 'startsAt' | 'price' | 'name';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  includePast?: boolean;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export const eventsApi = {
  async list(page = 1, limit = 12, includePast = false): Promise<PaginatedResult<EventItem>> {
    const res = await apiClient.get<ApiSuccessResponse<EventItem[]>>('/events', {
      params: { page, limit, ...(includePast ? { includePast: 'true' } : {}) },
    });
    return {
      items: res.data.data,
      meta: res.data.meta ?? { page, limit, total: res.data.data.length, totalPages: 1 },
    };
  },

  async search(filters: EventSearchFilters): Promise<PaginatedResult<EventItem>> {
    const params: Record<string, string | number> = {};
    if (filters.name?.trim()) params.name = filters.name.trim();
    if (filters.venue?.trim()) params.venue = filters.venue.trim();
    if (filters.category) params.category = filters.category;
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.minPrice !== undefined && filters.minPrice !== '') {
      params.minPrice = filters.minPrice;
    }
    if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
      params.maxPrice = filters.maxPrice;
    }
    if (filters.sort) params.sort = filters.sort;
    if (filters.order) params.order = filters.order;
    params.page = filters.page ?? 1;
    params.limit = filters.limit ?? 12;
    if (filters.includePast) params.includePast = 'true';

    const res = await apiClient.get<ApiSuccessResponse<EventItem[]>>('/events/search', { params });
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

  async getById(id: string): Promise<EventItem> {
    const res = await apiClient.get<ApiSuccessResponse<EventItem>>(`/events/${id}`);
    return res.data.data;
  },

  async create(payload: CreateEventPayload): Promise<EventItem> {
    const res = await apiClient.post<ApiSuccessResponse<EventItem>>('/events', payload);
    return res.data.data;
  },

  async update(id: string, payload: UpdateEventPayload): Promise<EventItem> {
    const res = await apiClient.put<ApiSuccessResponse<EventItem>>(`/events/${id}`, payload);
    return res.data.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await apiClient.delete<ApiSuccessResponse<{ id: string }>>(`/events/${id}`);
    return res.data.data;
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const res = await apiClient.post<ApiSuccessResponse<EventItem>>(`/events/${id}/add-seats`, {
      seats,
    });
    return res.data.data;
  },
};
