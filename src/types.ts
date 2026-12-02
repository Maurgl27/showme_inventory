export interface Category {
  id: string;
  name: string;
}

export interface InventoryItem {
  id: string;
  category_id: string;
  category_name: string;
  subcategory: string;
  description: string;
  brand_model: string;
  quantity: number;
  unit: string;
  original_currency: string;
  unit_cost_pyg: number;
  total_cost_pyg: number;
  supplier_invoice: string;
  purchase_date: string;
  location_status: string;
  notes: string;
  created_at?: string;
  updated_at?: string;
  attachment_count?: number;
  open_movements?: number;
}

export interface ItemAttachment {
  id: number;
  item_id: string;
  file_name: string;
  stored_name: string;
  mime_type: string;
  file_size: number;
  attachment_type: 'foto' | 'factura';
  created_at: string;
  signed_url?: string;
}

export interface ItemMovement {
  id: number;
  item_id: string;
  status_type: string;
  quantity: number;
  responsible: string;
  location: string;
  notes: string;
  movement_date: string;
  is_resolved: boolean | number;
  created_at: string;
  item_description?: string;
  item_category?: string;
  item_unit?: string;
  item_brand_model?: string;
}

export interface ItemDetail extends InventoryItem {
  attachments: ItemAttachment[];
  movements: ItemMovement[];
}

export interface CategoryStat {
  category_id: string;
  category_name: string;
  item_types: number;
  total_units: number;
  total_value_pyg: number;
  percentage: number;
}

export interface StatsResponse {
  totalItems: number;
  totalUnits: number;
  totalValuePyg: number;
  inUseCount: number;
  issueCount: number;
  openMovementsCount: number;
  byCategory: CategoryStat[];
  statusBreakdown: { status: string; count: number }[];
  topAssets: InventoryItem[];
}

export type TabKey = 'inventory' | 'movements' | 'stats' | 'tools';
