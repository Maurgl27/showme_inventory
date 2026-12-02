import type {
  Category,
  InventoryItem,
  ItemAttachment,
  ItemDetail,
  ItemMovement,
  StatsResponse
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getMeta: () =>
    request<{
      company: string;
      ruc: string;
      subtitle: string;
      lanUrl: string;
      categories: Category[];
    }>('/api/meta'),

  getNextId: (categoryId: string) =>
    request<{ id: string }>(`/api/items/next-id?category_id=${encodeURIComponent(categoryId)}`),

  getItems: () => request<InventoryItem[]>('/api/items'),

  getItemDetail: (id: string) => request<ItemDetail>(`/api/items/${encodeURIComponent(id)}`),

  createItem: (payload: Partial<InventoryItem>) =>
    request<InventoryItem>('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  updateItem: (id: string, payload: Partial<InventoryItem>) =>
    request<InventoryItem>(`/api/items/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  deleteItem: (id: string) =>
    request<{ ok: boolean }>(`/api/items/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),

  importItems: (items: Partial<InventoryItem>[]) =>
    request<{ ok: boolean; inserted: number; updated: number; total: number }>('/api/items/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    }),

  getMovements: () => request<ItemMovement[]>('/api/movements'),

  createMovement: (payload: {
    item_id: string;
    status_type: string;
    quantity: number;
    responsible: string;
    location: string;
    notes: string;
    movement_date: string;
    update_item_status?: boolean;
  }) =>
    request<ItemMovement>('/api/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  resolveMovement: (id: number, restoreStatus?: string) =>
    request<{ ok: boolean }>(`/api/movements/${id}/resolve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore_status: restoreStatus })
    }),

  deleteMovement: (id: number) =>
    request<{ ok: boolean }>(`/api/movements/${id}`, {
      method: 'DELETE'
    }),

  uploadAttachment: async (itemId: string, file: File, attachmentType: 'foto' | 'factura') => {
    const form = new FormData();
    form.append('file', file);
    form.append('attachment_type', attachmentType);
    return request<ItemAttachment>(`/api/items/${encodeURIComponent(itemId)}/attachments`, {
      method: 'POST',
      body: form
    });
  },

  deleteAttachment: (id: number) =>
    request<{ ok: boolean }>(`/api/attachments/${id}`, {
      method: 'DELETE'
    }),

  getStats: () => request<StatsResponse>('/api/stats')
};
