export interface Category {
  id: string;
  name: string;
}

export type DataClassification = 'Público' | 'Interno' | 'Confidencial';
export type DiskEncryptedOption = 'Sí' | 'No' | 'N/A';
export type StatusColor = 'auto' | 'emerald' | 'amber' | 'sky' | 'rose' | 'slate';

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
  status_color?: StatusColor;
  notes: string;
  // ISO Block 1: Identificación
  serial_number?: string;
  // ISO Block 2: Custodia
  assigned_to?: string;
  area_project?: string;
  last_verified_at?: string | null;
  // ISO Block 3: Mantenimiento y Salud
  warranty_expires_at?: string | null;
  inspection_interval_days?: number | null;
  last_maintenance_at?: string | null;
  next_maintenance_at?: string | null;
  requires_calibration?: boolean;
  calibration_interval_days?: number | null;
  next_calibration_at?: string | null;
  // ISO Block 4: Seguridad y Baja (ISO 27001)
  data_classification?: DataClassification;
  disk_encrypted?: DiskEncryptedOption;
  disposal_date?: string | null;
  disposal_reason?: string;
  secure_wipe_verified?: boolean;
  // Custom ISO Audit Checklist per asset (empty => uses Basic template)
  audit_checklist?: string[];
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

export interface AccessoryCheckItem {
  name: string;
  present: boolean;
}

export interface ItemMovement {
  id: number;
  item_id: string;
  status_type: string;
  quantity: number;
  responsible: string;
  location: string;
  origin_location?: string;
  destination_location?: string;
  current_location?: string;
  status_color?: StatusColor;
  notes: string;
  movement_date: string;
  is_resolved: boolean | number;
  created_at: string;
  movement_kind?: string;
  physical_condition?: string;
  accessories_checklist?: AccessoryCheckItem[];
  acta_signed?: boolean;
  acta_signed_at?: string | null;
  acta_code?: string;
  item_description?: string;
  item_category?: string;
  item_unit?: string;
  item_brand_model?: string;
  item_serial_number?: string;
}

export interface ItemMaintenanceLog {
  id: number;
  item_id: string;
  log_type: 'Preventivo' | 'Correctivo' | 'Calibración' | 'Inspección' | 'Firmware/Software' | 'Limpieza';
  performed_at: string;
  next_due_at?: string | null;
  technician_provider: string;
  cost_pyg: number;
  summary: string;
  battery_cycles?: number | null;
  firmware_version: string;
  created_at: string;
}

export interface AuditSchedule {
  id: number;
  name: string;
  scope_category_id: string | null;
  interval_days: number;
  lead_days_warning: number;
  last_completed_at: string | null;
  next_due_at: string;
  active: boolean;
  created_at?: string;
}

export interface AuditCheckResult {
  label: string;
  passed: boolean;
}

export interface AuditCheck {
  id: number;
  item_id: string;
  schedule_id: number | null;
  verified_at: string;
  verified_by?: string | null;
  status_found: 'Conforme' | 'Con observaciones' | 'No encontrado';
  notes: string;
  checklist_results?: AuditCheckResult[];
}

export interface AuditTemplate {
  id: number;
  name: string;
  is_default: boolean;
  items: string[];
  created_at?: string;
  updated_at?: string;
}

export interface SoftwareLicense {
  id: number;
  software_name: string;
  vendor: string;
  license_type: string;
  assigned_to: string;
  linked_item_id: string | null;
  renewal_date: string | null;
  cost_pyg: number;
  status: 'Activa' | 'Por vencer' | 'Revocada';
  notes: string;
  created_at?: string;
}

export interface ItemDetail extends InventoryItem {
  attachments: ItemAttachment[];
  movements: ItemMovement[];
  maintenanceLogs: ItemMaintenanceLog[];
}

export interface CategoryStat {
  category_id: string;
  category_name: string;
  item_types: number;
  total_units: number;
  total_value_pyg: number;
  percentage: number;
}

export interface IsoKpis {
  verifiedPercent: number;
  verifiedCount: number;
  maintenanceCompliancePercent: number;
  maintenanceScheduledCount: number;
  maintenanceOverdueCount: number;
  signedActasPercent: number;
  signedActasCount: number;
  totalActasCount: number;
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
  isoKpis?: IsoKpis;
}

export type UserRole = 'admin' | 'tecnico' | 'contador';

export interface UserProfile {
  user_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  active: boolean;
  created_at?: string;
}

export type InvoiceCategory =
  | 'Activo Fijo'
  | 'Servicio / Flete'
  | 'Mantenimiento'
  | 'Consumible / Campo'
  | 'Suscripción / Software'
  | 'Otro';

export type AccountingStatus = 'Pendiente' | 'Verificada' | 'Observada';
export type DriveSyncStatus = 'not_configured' | 'pending' | 'synced' | 'error';

export interface InvoiceRecord {
  id: number;
  invoice_number: string;
  invoice_date: string;
  supplier_name: string;
  supplier_ruc: string;
  category: InvoiceCategory | string;
  original_currency: string;
  total_pyg: number;
  linked_item_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  drive_file_id: string;
  drive_web_link: string;
  drive_sync_status: DriveSyncStatus;
  drive_error: string;
  accounting_status: AccountingStatus;
  accountant_notes: string;
  notes: string;
  uploaded_by?: string | null;
  created_at?: string;
  signed_url?: string;
}

export type TabKey =
  | 'inventory'
  | 'movements'
  | 'alerts'
  | 'invoices'
  | 'licenses'
  | 'stats'
  | 'tools'
  | 'users';
