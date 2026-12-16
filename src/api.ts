import { supabase } from './lib/supabase';
import type {
  AccessoryCheckItem,
  AccountingStatus,
  AuditCheck,
  AuditCheckResult,
  AuditSchedule,
  AuditTemplate,
  Category,
  CategoryStat,
  InventoryItem,
  InvoiceRecord,
  IsoKpis,
  ItemAttachment,
  ItemDetail,
  ItemMaintenanceLog,
  ItemMovement,
  SoftwareLicense,
  StatsResponse,
  StatusColor,
  UserProfile,
  UserRole
} from './types';

export const CATEGORIES: Category[] = [
  { id: '01', name: '1. Tecnología y Monitoreo Ambiental' },
  { id: '02', name: '2. Equipamiento de Campo y Herramientas' },
  { id: '03', name: '3. Infraestructura y Equipamiento de Sede' },
  { id: '04', name: '4. Iluminación y Electricidad de Sede' },
  { id: '05', name: '5. Útiles de Oficina y Gabinete' },
  { id: '06', name: '6. Menaje y Utensilios de Apoyo' }
];

const BUCKET_NAME = 'inventory-attachments';

function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageBlobIfLarge(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; mimeType: string }> {
  if (!mimeType.startsWith('image/') || blob.size <= 900 * 1024) {
    return { blob, mimeType };
  }
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('read error'));
      r.readAsDataURL(blob);
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('img decode error'));
      i.src = dataUrl;
    });
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { blob, mimeType };
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    if (compressed && compressed.size < blob.size) {
      return { blob: compressed, mimeType: 'image/jpeg' };
    }
    return { blob, mimeType };
  } catch {
    return { blob, mimeType };
  }
}

async function sendFileToDriveWebhook(params: {
  webhookUrl: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
  invoiceDate: string;
}): Promise<{ fileId: string; webViewLink: string }> {
  const payload = {
    webhookUrl: params.webhookUrl.trim(),
    fileName: params.fileName,
    mimeType: params.mimeType,
    base64Data: params.base64Data,
    invoiceDate: params.invoiceDate
  };

  let res = await fetch('/api/drive-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (res.status === 404) {
    res = await fetch(params.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        fileName: params.fileName,
        mimeType: params.mimeType,
        base64Data: params.base64Data,
        invoiceDate: params.invoiceDate
      })
    });
  }

  const rawText = await res.text();
  let json: { ok?: boolean; fileId?: string; webViewLink?: string; error?: string } = {};
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new Error(
      `Respuesta inválida de Google Drive (HTTP ${res.status}). Verificá la URL /exec y que el acceso sea "Cualquier persona".`
    );
  }

  if (!res.ok || !json.ok) {
    throw new Error(json.error || `Error Drive HTTP ${res.status}`);
  }
  return { fileId: json.fileId || '', webViewLink: json.webViewLink || '' };
}

async function computeNextId(categoryId = '01'): Promise<string> {
  const cat = String(categoryId).padStart(2, '0');
  const { data, error } = await supabase.from('items').select('id');
  throwIfError(error);

  let maxSeq = 0;
  for (const r of data || []) {
    const match = String(r.id).match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `SW-${cat}-${String(maxSeq + 1).padStart(4, '0')}`;
}

function buildIsoItemFields(payload: Partial<InventoryItem>) {
  const fields: Record<string, unknown> = {};
  if (payload.serial_number !== undefined) fields.serial_number = payload.serial_number.trim();
  if (payload.assigned_to !== undefined) fields.assigned_to = payload.assigned_to.trim();
  if (payload.area_project !== undefined) fields.area_project = payload.area_project.trim();
  if (payload.warranty_expires_at !== undefined) {
    fields.warranty_expires_at = payload.warranty_expires_at || null;
  }
  if (payload.inspection_interval_days !== undefined) {
    fields.inspection_interval_days = payload.inspection_interval_days || null;
  }
  if (payload.last_maintenance_at !== undefined) {
    fields.last_maintenance_at = payload.last_maintenance_at || null;
  }
  if (payload.next_maintenance_at !== undefined) {
    fields.next_maintenance_at = payload.next_maintenance_at || null;
  }
  if (payload.requires_calibration !== undefined) {
    fields.requires_calibration = Boolean(payload.requires_calibration);
  }
  if (payload.calibration_interval_days !== undefined) {
    fields.calibration_interval_days = payload.calibration_interval_days || null;
  }
  if (payload.next_calibration_at !== undefined) {
    fields.next_calibration_at = payload.next_calibration_at || null;
  }
  if (payload.data_classification !== undefined) {
    fields.data_classification = payload.data_classification;
  }
  if (payload.disk_encrypted !== undefined) {
    fields.disk_encrypted = payload.disk_encrypted;
  }
  if (payload.disposal_date !== undefined) {
    fields.disposal_date = payload.disposal_date || null;
  }
  if (payload.disposal_reason !== undefined) {
    fields.disposal_reason = payload.disposal_reason.trim();
  }
  if (payload.secure_wipe_verified !== undefined) {
    fields.secure_wipe_verified = Boolean(payload.secure_wipe_verified);
  }
  if (payload.audit_checklist !== undefined) {
    fields.audit_checklist = payload.audit_checklist.map((s) => s.trim()).filter(Boolean);
  }
  if (payload.status_color !== undefined) {
    fields.status_color = payload.status_color;
  }
  return fields;
}

export const api = {
  getMeta: async () => ({
    company: 'SHOWMEWHERE E.A.S.',
    ruc: '80174669-8',
    subtitle:
      'Gestión de Proyectos de Carbono, Monitoreo Ambiental, Fotogrametría e Infraestructura Operativa',
    lanUrl: window.location.origin,
    categories: CATEGORIES
  }),

  getNextId: async (categoryId: string) => {
    const id = await computeNextId(categoryId);
    return { id };
  },

  getItems: async (): Promise<InventoryItem[]> => {
    const [itemsRes, attRes, movRes] = await Promise.all([
      supabase.from('items').select('*').order('id', { ascending: true }),
      supabase.from('item_attachments').select('item_id'),
      supabase.from('item_movements').select('item_id').eq('is_resolved', false)
    ]);

    throwIfError(itemsRes.error);
    throwIfError(attRes.error);
    throwIfError(movRes.error);

    const attCounts = new Map<string, number>();
    for (const a of attRes.data || []) {
      attCounts.set(a.item_id, (attCounts.get(a.item_id) || 0) + 1);
    }

    const openMovCounts = new Map<string, number>();
    for (const m of movRes.data || []) {
      openMovCounts.set(m.item_id, (openMovCounts.get(m.item_id) || 0) + 1);
    }

    return (itemsRes.data || []).map((item) => ({
      ...item,
      quantity: Number(item.quantity || 0),
      unit_cost_pyg: Number(item.unit_cost_pyg || 0),
      total_cost_pyg: Number(item.total_cost_pyg || 0),
      attachment_count: attCounts.get(item.id) || 0,
      open_movements: openMovCounts.get(item.id) || 0
    }));
  },

  getItemDetail: async (id: string): Promise<ItemDetail> => {
    const [itemRes, attRes, movRes, maintRes] = await Promise.all([
      supabase.from('items').select('*').eq('id', id).single(),
      supabase
        .from('item_attachments')
        .select('*')
        .eq('item_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('item_movements')
        .select('*')
        .eq('item_id', id)
        .order('movement_date', { ascending: false })
        .order('id', { ascending: false }),
      supabase
        .from('item_maintenance_logs')
        .select('*')
        .eq('item_id', id)
        .order('performed_at', { ascending: false })
        .order('id', { ascending: false })
    ]);

    throwIfError(itemRes.error);
    throwIfError(attRes.error);
    throwIfError(movRes.error);
    throwIfError(maintRes.error);

    const rawAttachments = (attRes.data || []) as ItemAttachment[];
    const attachmentsWithUrls = await Promise.all(
      rawAttachments.map(async (att) => {
        const { data: signed } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(att.stored_name, 3600);
        return {
          ...att,
          file_size: Number(att.file_size || 0),
          signed_url: signed?.signedUrl || ''
        };
      })
    );

    return {
      ...itemRes.data,
      quantity: Number(itemRes.data.quantity || 0),
      unit_cost_pyg: Number(itemRes.data.unit_cost_pyg || 0),
      total_cost_pyg: Number(itemRes.data.total_cost_pyg || 0),
      attachments: attachmentsWithUrls,
      movements: (movRes.data || []) as ItemMovement[],
      maintenanceLogs: (maintRes.data || []).map((l) => ({
        ...l,
        cost_pyg: Number(l.cost_pyg || 0)
      })) as ItemMaintenanceLog[]
    };
  },

  createItem: async (payload: Partial<InventoryItem>): Promise<InventoryItem> => {
    const categoryId = String(payload.category_id || '01').padStart(2, '0');
    const catObj = CATEGORIES.find((c) => c.id === categoryId);
    const id = (payload.id && String(payload.id).trim()) || (await computeNextId(categoryId));
    const quantity = Math.max(0, Number(payload.quantity ?? 1) || 0);
    const unitCost = Math.max(0, Math.round(Number(payload.unit_cost_pyg ?? 0) || 0));
    const totalCost =
      payload.total_cost_pyg !== undefined
        ? Math.max(0, Math.round(Number(payload.total_cost_pyg) || 0))
        : quantity * unitCost;

    const { data, error } = await supabase
      .from('items')
      .insert({
        id,
        category_id: categoryId,
        category_name: payload.category_name || (catObj ? catObj.name : `${categoryId}. Otros`),
        subcategory: String(payload.subcategory || '').trim(),
        description: String(payload.description || '').trim(),
        brand_model: String(payload.brand_model || 'S/D').trim(),
        quantity,
        unit: String(payload.unit || 'Unid.').trim(),
        original_currency: String(payload.original_currency || 'PYG').trim(),
        unit_cost_pyg: unitCost,
        total_cost_pyg: totalCost,
        supplier_invoice: String(payload.supplier_invoice || '').trim(),
        purchase_date: String(payload.purchase_date || '').trim(),
        location_status: String(payload.location_status || 'Operativo - Campo').trim(),
        notes: String(payload.notes || '').trim(),
        ...buildIsoItemFields(payload)
      })
      .select('*')
      .single();

    throwIfError(error);
    return data as InventoryItem;
  },

  updateItem: async (id: string, payload: Partial<InventoryItem>): Promise<InventoryItem> => {
    const categoryId = payload.category_id ? String(payload.category_id).padStart(2, '0') : undefined;
    const catObj = categoryId ? CATEGORIES.find((c) => c.id === categoryId) : undefined;
    const quantity = payload.quantity !== undefined ? Math.max(0, Number(payload.quantity) || 0) : undefined;
    const unitCost =
      payload.unit_cost_pyg !== undefined
        ? Math.max(0, Math.round(Number(payload.unit_cost_pyg) || 0))
        : undefined;
    const totalCost =
      payload.total_cost_pyg !== undefined
        ? Math.max(0, Math.round(Number(payload.total_cost_pyg) || 0))
        : quantity !== undefined && unitCost !== undefined
          ? quantity * unitCost
          : undefined;

    const updateObj: Record<string, unknown> = {
      ...buildIsoItemFields(payload)
    };
    if (categoryId !== undefined) updateObj.category_id = categoryId;
    if (payload.category_name !== undefined || catObj) {
      updateObj.category_name = payload.category_name ?? catObj?.name;
    }
    if (payload.subcategory !== undefined) updateObj.subcategory = payload.subcategory.trim();
    if (payload.description !== undefined) updateObj.description = payload.description.trim();
    if (payload.brand_model !== undefined) updateObj.brand_model = payload.brand_model.trim();
    if (quantity !== undefined) updateObj.quantity = quantity;
    if (payload.unit !== undefined) updateObj.unit = payload.unit.trim();
    if (payload.original_currency !== undefined) {
      updateObj.original_currency = payload.original_currency.trim();
    }
    if (unitCost !== undefined) updateObj.unit_cost_pyg = unitCost;
    if (totalCost !== undefined) updateObj.total_cost_pyg = totalCost;
    if (payload.supplier_invoice !== undefined) {
      updateObj.supplier_invoice = payload.supplier_invoice.trim();
    }
    if (payload.purchase_date !== undefined) updateObj.purchase_date = payload.purchase_date.trim();
    if (payload.location_status !== undefined) {
      updateObj.location_status = payload.location_status.trim();
    }
    if (payload.notes !== undefined) updateObj.notes = payload.notes.trim();

    const { data, error } = await supabase
      .from('items')
      .update(updateObj)
      .eq('id', id)
      .select('*')
      .single();

    throwIfError(error);
    return data as InventoryItem;
  },

  deleteItem: async (id: string) => {
    const { data: atts } = await supabase
      .from('item_attachments')
      .select('stored_name')
      .eq('item_id', id);

    if (atts && atts.length > 0) {
      await supabase.storage
        .from(BUCKET_NAME)
        .remove(atts.map((a) => a.stored_name));
    }

    const { error } = await supabase.from('items').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  importItems: async (rows: Partial<InventoryItem>[]) => {
    const { data: existingRows, error: exErr } = await supabase.from('items').select('id');
    throwIfError(exErr);

    const existingIds = new Set((existingRows || []).map((r) => r.id));
    let maxSeq = 0;
    for (const id of existingIds) {
      const m = String(id).match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    }

    let inserted = 0;
    let updated = 0;
    const toUpsert: Record<string, unknown>[] = [];

    for (const r of rows) {
      if (!r.description || !String(r.description).trim()) continue;
      const catId = String(r.category_id || '01').padStart(2, '0');
      const catObj = CATEGORIES.find((c) => c.id === catId);
      let id = r.id ? String(r.id).trim() : '';
      if (!id) {
        maxSeq += 1;
        id = `SW-${catId}-${String(maxSeq).padStart(4, '0')}`;
      }

      if (existingIds.has(id)) updated += 1;
      else {
        inserted += 1;
        existingIds.add(id);
      }

      const quantity = Math.max(0, Number(r.quantity ?? 1) || 0);
      const unitCost = Math.max(0, Math.round(Number(r.unit_cost_pyg ?? 0) || 0));
      const totalCost =
        r.total_cost_pyg !== undefined && String(r.total_cost_pyg) !== ''
          ? Math.max(0, Math.round(Number(r.total_cost_pyg) || 0))
          : quantity * unitCost;

      toUpsert.push({
        id,
        category_id: catId,
        category_name: String(r.category_name || (catObj ? catObj.name : `${catId}. Otros`)).trim(),
        subcategory: String(r.subcategory || '').trim(),
        description: String(r.description).trim(),
        brand_model: String(r.brand_model || 'S/D').trim(),
        quantity,
        unit: String(r.unit || 'Unid.').trim(),
        original_currency: String(r.original_currency || 'PYG').trim(),
        unit_cost_pyg: unitCost,
        total_cost_pyg: totalCost,
        supplier_invoice: String(r.supplier_invoice || '').trim(),
        purchase_date: String(r.purchase_date || '').trim(),
        location_status: String(r.location_status || 'Operativo - Campo').trim(),
        notes: String(r.notes || '').trim()
      });
    }

    if (toUpsert.length > 0) {
      const { error } = await supabase.from('items').upsert(toUpsert, { onConflict: 'id' });
      throwIfError(error);
    }

    return { ok: true, inserted, updated, total: inserted + updated };
  },

  getMovements: async (): Promise<ItemMovement[]> => {
    const { data, error } = await supabase
      .from('item_movements')
      .select('*, items(description, category_name, unit, brand_model, serial_number)')
      .order('is_resolved', { ascending: true })
      .order('movement_date', { ascending: false })
      .order('id', { ascending: false });

    throwIfError(error);

    return (data || []).map((m) => {
      const joined = m.items as
        | {
            description?: string;
            category_name?: string;
            unit?: string;
            brand_model?: string;
            serial_number?: string;
          }
        | null;
      return {
        id: m.id,
        item_id: m.item_id,
        status_type: m.status_type,
        quantity: m.quantity,
        responsible: m.responsible,
        location: m.location,
        origin_location: m.origin_location || '',
        destination_location: m.destination_location || '',
        current_location: m.current_location || m.location || '',
        status_color: (m.status_color || 'auto') as StatusColor,
        notes: m.notes,
        movement_date: m.movement_date,
        is_resolved: m.is_resolved,
        created_at: m.created_at,
        movement_kind: m.movement_kind || 'Asignación',
        physical_condition: m.physical_condition || 'Bueno',
        accessories_checklist: Array.isArray(m.accessories_checklist) ? m.accessories_checklist : [],
        acta_signed: Boolean(m.acta_signed),
        acta_signed_at: m.acta_signed_at,
        acta_code: m.acta_code || '',
        item_description: joined?.description || '',
        item_category: joined?.category_name || '',
        item_unit: joined?.unit || 'Unid.',
        item_brand_model: joined?.brand_model || '',
        item_serial_number: joined?.serial_number || ''
      };
    });
  },

  createMovement: async (payload: {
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
    update_item_status?: boolean;
    movement_kind?: string;
    physical_condition?: string;
    accessories_checklist?: AccessoryCheckItem[];
    acta_signed?: boolean;
  }): Promise<ItemMovement> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const year = new Date().getFullYear();
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const actaCode = `ACTA-${year}-${rand}`;

    const originLoc = (payload.origin_location || '').trim();
    const destLoc = (payload.destination_location || '').trim();
    const currentLoc = (payload.current_location || payload.location || destLoc).trim();
    const chosenColor: StatusColor = payload.status_color || 'auto';

    const { data, error } = await supabase
      .from('item_movements')
      .insert({
        item_id: payload.item_id,
        status_type: payload.status_type.trim(),
        quantity: Math.max(1, Number(payload.quantity || 1)),
        responsible: payload.responsible.trim(),
        location: currentLoc || destLoc || originLoc,
        origin_location: originLoc,
        destination_location: destLoc,
        current_location: currentLoc,
        status_color: chosenColor,
        notes: payload.notes.trim(),
        movement_date: payload.movement_date,
        is_resolved: payload.status_type.toLowerCase().includes('devuelto'),
        movement_kind: payload.movement_kind || 'Asignación',
        physical_condition: payload.physical_condition || 'Bueno',
        accessories_checklist: payload.accessories_checklist || [],
        acta_signed: Boolean(payload.acta_signed),
        acta_signed_at: payload.acta_signed ? new Date().toISOString() : null,
        acta_code: actaCode,
        created_by: user?.id ?? null
      })
      .select('*')
      .single();

    throwIfError(error);

    if (payload.update_item_status !== false) {
      const statusText = payload.status_type.trim();
      const nextStatus = currentLoc ? `${statusText} - ${currentLoc}` : statusText;
      const itemUpdate: Record<string, unknown> = {
        location_status: nextStatus,
        status_color: chosenColor
      };
      if (payload.responsible.trim()) {
        itemUpdate.assigned_to = statusText.toLowerCase().includes('devuelto')
          ? ''
          : payload.responsible.trim();
      }
      if (currentLoc || destLoc) {
        itemUpdate.area_project = destLoc || currentLoc;
      }
      const { error: syncErr } = await supabase
        .from('items')
        .update(itemUpdate)
        .eq('id', payload.item_id);
      throwIfError(syncErr);
    }

    return data as ItemMovement;
  },

  signMovementActa: async (id: number) => {
    const { data: mov, error: getErr } = await supabase
      .from('item_movements')
      .select('*')
      .eq('id', id)
      .single();
    throwIfError(getErr);

    const { error } = await supabase
      .from('item_movements')
      .update({ acta_signed: true, acta_signed_at: new Date().toISOString() })
      .eq('id', id);
    throwIfError(error);

    // Sync item with the signed acta's status, current location & color
    if (mov?.item_id) {
      const currentLoc = (mov.current_location || mov.location || '').trim();
      const statusText = String(mov.status_type || '').trim();
      const nextStatus = currentLoc ? `${statusText} - ${currentLoc}` : statusText;
      const patch: Record<string, unknown> = {
        location_status: nextStatus,
        status_color: mov.status_color || 'auto'
      };
      if (mov.responsible) {
        patch.assigned_to = statusText.toLowerCase().includes('devuelto') ? '' : mov.responsible;
      }
      const { error: syncErr } = await supabase
        .from('items')
        .update(patch)
        .eq('id', mov.item_id);
      throwIfError(syncErr);
    }

    return { ok: true };
  },

  resolveMovement: async (id: number, restoreStatus?: string) => {
    const { data: mov, error: getErr } = await supabase
      .from('item_movements')
      .select('item_id, origin_location')
      .eq('id', id)
      .single();
    throwIfError(getErr);

    const { error } = await supabase
      .from('item_movements')
      .update({ is_resolved: true })
      .eq('id', id);
    throwIfError(error);

    if (mov?.item_id) {
      const returnLoc = (mov.origin_location || '').trim();
      const finalStatus = returnLoc
        ? `Operativo - ${returnLoc}`
        : restoreStatus || 'Operativo - Depósito';
      const { error: syncErr } = await supabase
        .from('items')
        .update({ location_status: finalStatus, status_color: 'emerald', assigned_to: '' })
        .eq('id', mov.item_id);
      throwIfError(syncErr);
    }
    return { ok: true };
  },

  deleteMovement: async (id: number) => {
    const { error } = await supabase.from('item_movements').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  // Maintenance Logs (Hoja de Vida Técnica)
  createMaintenanceLog: async (payload: {
    item_id: string;
    log_type: ItemMaintenanceLog['log_type'];
    performed_at: string;
    next_due_at?: string | null;
    technician_provider: string;
    cost_pyg: number;
    summary: string;
    battery_cycles?: number | null;
    firmware_version?: string;
  }): Promise<ItemMaintenanceLog> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('item_maintenance_logs')
      .insert({
        item_id: payload.item_id,
        log_type: payload.log_type,
        performed_at: payload.performed_at,
        next_due_at: payload.next_due_at || null,
        technician_provider: payload.technician_provider.trim(),
        cost_pyg: Math.max(0, Math.round(Number(payload.cost_pyg || 0))),
        summary: payload.summary.trim(),
        battery_cycles:
          payload.battery_cycles !== undefined && payload.battery_cycles !== null
            ? Number(payload.battery_cycles)
            : null,
        firmware_version: (payload.firmware_version || '').trim(),
        created_by: user?.id ?? null
      })
      .select('*')
      .single();

    throwIfError(error);

    // Sync item's maintenance/calibration dates automatically
    const { data: itemRow } = await supabase
      .from('items')
      .select('inspection_interval_days, calibration_interval_days')
      .eq('id', payload.item_id)
      .single();

    const itemPatch: Record<string, unknown> = {
      last_maintenance_at: payload.performed_at
    };

    if (payload.log_type === 'Calibración') {
      if (payload.next_due_at) {
        itemPatch.next_calibration_at = payload.next_due_at;
      } else if (itemRow?.calibration_interval_days) {
        itemPatch.next_calibration_at = addDaysIso(
          payload.performed_at,
          Number(itemRow.calibration_interval_days)
        );
      }
    } else {
      if (payload.next_due_at) {
        itemPatch.next_maintenance_at = payload.next_due_at;
      } else if (itemRow?.inspection_interval_days) {
        itemPatch.next_maintenance_at = addDaysIso(
          payload.performed_at,
          Number(itemRow.inspection_interval_days)
        );
      }
    }

    await supabase.from('items').update(itemPatch).eq('id', payload.item_id);

    return data as ItemMaintenanceLog;
  },

  deleteMaintenanceLog: async (id: number) => {
    const { error } = await supabase.from('item_maintenance_logs').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  // Audit Schedules & Mini-Audits
  getAuditSchedules: async (): Promise<AuditSchedule[]> => {
    const { data, error } = await supabase
      .from('audit_schedules')
      .select('*')
      .order('next_due_at', { ascending: true });
    throwIfError(error);
    return (data || []) as AuditSchedule[];
  },

  createAuditSchedule: async (payload: {
    name: string;
    scope_category_id: string | null;
    interval_days: number;
    lead_days_warning: number;
    next_due_at: string;
  }): Promise<AuditSchedule> => {
    const { data, error } = await supabase
      .from('audit_schedules')
      .insert({
        name: payload.name.trim(),
        scope_category_id: payload.scope_category_id || null,
        interval_days: Math.max(1, Number(payload.interval_days || 30)),
        lead_days_warning: Math.max(0, Number(payload.lead_days_warning ?? 5)),
        next_due_at: payload.next_due_at,
        active: true
      })
      .select('*')
      .single();
    throwIfError(error);
    return data as AuditSchedule;
  },

  updateAuditSchedule: async (id: number, patch: Partial<AuditSchedule>) => {
    const { error } = await supabase.from('audit_schedules').update(patch).eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  completeAuditSchedule: async (id: number, intervalDays: number) => {
    const today = new Date().toISOString().slice(0, 10);
    const nextDue = addDaysIso(today, Math.max(1, intervalDays));
    const { error } = await supabase
      .from('audit_schedules')
      .update({ last_completed_at: today, next_due_at: nextDue })
      .eq('id', id);
    throwIfError(error);
    return { ok: true, next_due_at: nextDue };
  },

  deleteAuditSchedule: async (id: number) => {
    const { error } = await supabase.from('audit_schedules').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  getAuditChecks: async (): Promise<AuditCheck[]> => {
    const { data, error } = await supabase
      .from('audit_checks')
      .select('*')
      .order('verified_at', { ascending: false })
      .limit(200);
    throwIfError(error);
    return (data || []) as AuditCheck[];
  },

  recordAuditCheck: async (payload: {
    item_id: string;
    schedule_id?: number | null;
    status_found: AuditCheck['status_found'];
    notes?: string;
    checklist_results?: AuditCheckResult[];
  }): Promise<AuditCheck> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('audit_checks')
      .insert({
        item_id: payload.item_id,
        schedule_id: payload.schedule_id ?? null,
        verified_at: nowIso,
        verified_by: user?.id ?? null,
        status_found: payload.status_found,
        notes: (payload.notes || '').trim(),
        checklist_results: payload.checklist_results || []
      })
      .select('*')
      .single();
    throwIfError(error);

    await supabase.from('items').update({ last_verified_at: nowIso }).eq('id', payload.item_id);
    return data as AuditCheck;
  },

  // Audit Templates (Basic & Reusable)
  getAuditTemplates: async (): Promise<AuditTemplate[]> => {
    const { data, error } = await supabase
      .from('audit_templates')
      .select('*')
      .order('is_default', { ascending: false })
      .order('name', { ascending: true });
    throwIfError(error);
    return (data || []).map((t) => ({
      ...t,
      items: Array.isArray(t.items) ? t.items : []
    })) as AuditTemplate[];
  },

  createAuditTemplate: async (name: string, items: string[]): Promise<AuditTemplate> => {
    const { data, error } = await supabase
      .from('audit_templates')
      .insert({
        name: name.trim(),
        is_default: false,
        items: items.map((s) => s.trim()).filter(Boolean)
      })
      .select('*')
      .single();
    throwIfError(error);
    return data as AuditTemplate;
  },

  updateAuditTemplate: async (id: number, patch: { name?: string; items?: string[] }) => {
    const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) body.name = patch.name.trim();
    if (patch.items !== undefined) body.items = patch.items.map((s) => s.trim()).filter(Boolean);
    const { error } = await supabase.from('audit_templates').update(body).eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  deleteAuditTemplate: async (id: number) => {
    const { error } = await supabase.from('audit_templates').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  // Software Licenses & Offboarding
  getSoftwareLicenses: async (): Promise<SoftwareLicense[]> => {
    const { data, error } = await supabase
      .from('software_licenses')
      .select('*')
      .order('software_name', { ascending: true });
    throwIfError(error);
    return (data || []).map((l) => ({ ...l, cost_pyg: Number(l.cost_pyg || 0) })) as SoftwareLicense[];
  },

  createSoftwareLicense: async (
    payload: Omit<SoftwareLicense, 'id' | 'created_at'>
  ): Promise<SoftwareLicense> => {
    const { data, error } = await supabase
      .from('software_licenses')
      .insert({
        software_name: payload.software_name.trim(),
        vendor: payload.vendor.trim(),
        license_type: payload.license_type,
        assigned_to: payload.assigned_to.trim(),
        linked_item_id: payload.linked_item_id || null,
        renewal_date: payload.renewal_date || null,
        cost_pyg: Math.max(0, Math.round(Number(payload.cost_pyg || 0))),
        status: payload.status,
        notes: payload.notes.trim()
      })
      .select('*')
      .single();
    throwIfError(error);
    return data as SoftwareLicense;
  },

  updateSoftwareLicense: async (id: number, patch: Partial<SoftwareLicense>) => {
    const { error } = await supabase.from('software_licenses').update(patch).eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  deleteSoftwareLicense: async (id: number) => {
    const { error } = await supabase.from('software_licenses').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  uploadAttachment: async (
    itemId: string,
    file: File,
    attachmentType: 'foto' | 'factura'
  ): Promise<ItemAttachment> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${itemId}/${Date.now()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    throwIfError(uploadErr);

    const { data, error } = await supabase
      .from('item_attachments')
      .insert({
        item_id: itemId,
        file_name: file.name,
        stored_name: storagePath,
        mime_type: file.type || 'application/octet-stream',
        file_size: file.size,
        attachment_type: attachmentType,
        uploaded_by: user?.id ?? null
      })
      .select('*')
      .single();

    throwIfError(error);
    return data as ItemAttachment;
  },

  deleteAttachment: async (id: number) => {
    const { data: att, error: fetchErr } = await supabase
      .from('item_attachments')
      .select('stored_name')
      .eq('id', id)
      .single();
    throwIfError(fetchErr);

    if (att?.stored_name) {
      await supabase.storage.from(BUCKET_NAME).remove([att.stored_name]);
    }

    const { error } = await supabase.from('item_attachments').delete().eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  getStats: async (): Promise<StatsResponse> => {
    const [itemsRes, movRes] = await Promise.all([
      supabase.from('items').select('*'),
      supabase.from('item_movements').select('status_type, is_resolved, acta_signed')
    ]);

    throwIfError(itemsRes.error);
    throwIfError(movRes.error);

    const items = (itemsRes.data || []).map((i) => ({
      ...i,
      quantity: Number(i.quantity || 0),
      unit_cost_pyg: Number(i.unit_cost_pyg || 0),
      total_cost_pyg: Number(i.total_cost_pyg || 0)
    })) as InventoryItem[];

    const allMovements = movRes.data || [];
    const openMovements = allMovements.filter((m) => !m.is_resolved);

    const totalItems = items.length;
    const totalUnits = items.reduce((acc, i) => acc + i.quantity, 0);
    const totalValuePyg = items.reduce((acc, i) => acc + i.total_cost_pyg, 0);

    const byCategoryMap = new Map<string, CategoryStat>();
    for (const cat of CATEGORIES) {
      byCategoryMap.set(cat.id, {
        category_id: cat.id,
        category_name: cat.name,
        item_types: 0,
        total_units: 0,
        total_value_pyg: 0,
        percentage: 0
      });
    }

    for (const item of items) {
      const key = item.category_id || '99';
      if (!byCategoryMap.has(key)) {
        byCategoryMap.set(key, {
          category_id: key,
          category_name: item.category_name || `${key}. Otros`,
          item_types: 0,
          total_units: 0,
          total_value_pyg: 0,
          percentage: 0
        });
      }
      const entry = byCategoryMap.get(key)!;
      entry.item_types += 1;
      entry.total_units += item.quantity;
      entry.total_value_pyg += item.total_cost_pyg;
    }

    const byCategory = Array.from(byCategoryMap.values()).map((c) => ({
      ...c,
      percentage: totalValuePyg > 0 ? c.total_value_pyg / totalValuePyg : 0
    }));

    const statusMap = new Map<string, number>();
    for (const item of items) {
      const s = item.location_status || 'Sin estado';
      statusMap.set(s, (statusMap.get(s) || 0) + 1);
    }

    const topAssets = [...items]
      .sort((a, b) => b.total_cost_pyg - a.total_cost_pyg)
      .slice(0, 8);

    const inUseCount = openMovements.filter((m) =>
      ['En uso / Campo', 'En mantenimiento'].includes(m.status_type)
    ).length;
    const issueCount = openMovements.filter((m) =>
      ['Dañado / Roto', 'Perdido', 'Dado de baja'].includes(m.status_type)
    ).length;

    // ISO KPIs calculation
    const todayStr = new Date().toISOString().slice(0, 10);
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const verifiedCount = items.filter(
      (i) => i.last_verified_at && new Date(i.last_verified_at) >= ninetyDaysAgo
    ).length;
    const verifiedPercent = totalItems > 0 ? (verifiedCount / totalItems) * 100 : 0;

    const scheduledItems = items.filter((i) => i.next_maintenance_at || i.next_calibration_at);
    const overdueMaint = scheduledItems.filter(
      (i) =>
        (i.next_maintenance_at && i.next_maintenance_at < todayStr) ||
        (i.next_calibration_at && i.next_calibration_at < todayStr)
    ).length;
    const maintenanceCompliancePercent =
      scheduledItems.length > 0
        ? ((scheduledItems.length - overdueMaint) / scheduledItems.length) * 100
        : 100;

    const totalActasCount = allMovements.length;
    const signedActasCount = allMovements.filter((m) => Boolean(m.acta_signed)).length;
    const signedActasPercent =
      totalActasCount > 0 ? (signedActasCount / totalActasCount) * 100 : 100;

    const isoKpis: IsoKpis = {
      verifiedPercent,
      verifiedCount,
      maintenanceCompliancePercent,
      maintenanceScheduledCount: scheduledItems.length,
      maintenanceOverdueCount: overdueMaint,
      signedActasPercent,
      signedActasCount,
      totalActasCount
    };

    return {
      totalItems,
      totalUnits,
      totalValuePyg,
      inUseCount,
      issueCount,
      openMovementsCount: openMovements.length,
      byCategory,
      statusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count
      })),
      topAssets,
      isoKpis
    };
  },

  // -------------------------------------------------------------------------
  // User Profiles & RBAC Roles
  // -------------------------------------------------------------------------
  getMyProfile: async (userId: string, email: string): Promise<UserProfile> => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        return { user_id: userId, email, full_name: '', role: 'admin', active: true };
      }
      if (!data) {
        return { user_id: userId, email, full_name: '', role: 'tecnico', active: true };
      }
      return data as UserProfile;
    } catch {
      return { user_id: userId, email, full_name: '', role: 'admin', active: true };
    }
  },

  getAllUserProfiles: async (): Promise<UserProfile[]> => {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) return [];
    return (data || []) as UserProfile[];
  },

  updateUserProfile: async (
    userId: string,
    patch: { role?: UserRole; full_name?: string; active?: boolean }
  ) => {
    const { error } = await supabase
      .from('user_profiles')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('user_id', userId);
    throwIfError(error);
    return { ok: true };
  },

  // -------------------------------------------------------------------------
  // Google Drive Webhook Setting
  // -------------------------------------------------------------------------
  getDriveWebhookUrl: async (): Promise<string> => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'drive_webhook_url')
        .maybeSingle();
      if (error) return '';
      return data?.value || '';
    } catch {
      return '';
    }
  },

  saveDriveWebhookUrl: async (url: string) => {
    const { error } = await supabase.from('app_settings').upsert(
      {
        key: 'drive_webhook_url',
        value: url.trim(),
        updated_at: new Date().toISOString()
      },
      { onConflict: 'key' }
    );
    throwIfError(error);
    return { ok: true };
  },

  // -------------------------------------------------------------------------
  // Invoices & Accounting Receipts (+ Auto-sync to Google Drive)
  // -------------------------------------------------------------------------
  getInvoices: async (): Promise<InvoiceRecord[]> => {
    const { data, error } = await supabase
      .from('invoices')
      .select('*')
      .order('invoice_date', { ascending: false })
      .order('id', { ascending: false });
    if (error) return [];

    const rows = (data || []) as InvoiceRecord[];
    return Promise.all(
      rows.map(async (inv) => {
        let signedUrl = '';
        if (inv.storage_path) {
          const { data: signed } = await supabase.storage
            .from(BUCKET_NAME)
            .createSignedUrl(inv.storage_path, 3600);
          signedUrl = signed?.signedUrl || '';
        }
        return {
          ...inv,
          total_pyg: Number(inv.total_pyg || 0),
          signed_url: signedUrl
        };
      })
    );
  },

  createInvoice: async (
    payload: {
      invoice_number: string;
      invoice_date: string;
      supplier_name: string;
      supplier_ruc: string;
      category: string;
      original_currency: string;
      total_pyg: number;
      linked_item_id: string | null;
      notes: string;
    },
    file: File | null
  ): Promise<InvoiceRecord> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    let storagePath = '';
    let fileName = '';
    let mimeType = '';
    let driveMimeType = '';
    let base64Data = '';

    if (file) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      storagePath = `invoices/${payload.invoice_date.slice(0, 7)}/${Date.now()}-${safeName}`;
      fileName = file.name;
      mimeType = file.type || 'application/pdf';

      const { error: upErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, file, { contentType: mimeType, upsert: false });
      throwIfError(upErr);

      const prepared = await compressImageBlobIfLarge(file, mimeType);
      driveMimeType = prepared.mimeType;
      base64Data = await blobToBase64(prepared.blob);
    }

    const webhookUrl = await api.getDriveWebhookUrl();
    const initialSyncStatus = !file
      ? 'not_configured'
      : webhookUrl
        ? 'pending'
        : 'not_configured';

    const { data: created, error } = await supabase
      .from('invoices')
      .insert({
        invoice_number: payload.invoice_number.trim(),
        invoice_date: payload.invoice_date,
        supplier_name: payload.supplier_name.trim(),
        supplier_ruc: payload.supplier_ruc.trim(),
        category: payload.category,
        original_currency: payload.original_currency.trim() || 'PYG',
        total_pyg: Math.max(0, Math.round(Number(payload.total_pyg || 0))),
        linked_item_id: payload.linked_item_id || null,
        file_name: fileName,
        storage_path: storagePath,
        mime_type: mimeType,
        drive_sync_status: initialSyncStatus,
        notes: payload.notes.trim(),
        uploaded_by: user?.id ?? null
      })
      .select('*')
      .single();

    throwIfError(error);
    const inv = created as InvoiceRecord;

    if (file && webhookUrl && base64Data) {
      try {
        const cleanFileName = `${payload.invoice_date}_${payload.invoice_number.replace(/[^a-zA-Z0-9_-]/g, '_')}_${file.name}`;
        const driveRes = await sendFileToDriveWebhook({
          webhookUrl,
          fileName: cleanFileName,
          mimeType: driveMimeType || mimeType,
          base64Data,
          invoiceDate: payload.invoice_date
        });
        await supabase
          .from('invoices')
          .update({
            drive_file_id: driveRes.fileId,
            drive_web_link: driveRes.webViewLink,
            drive_sync_status: 'synced',
            drive_error: ''
          })
          .eq('id', inv.id);
        inv.drive_file_id = driveRes.fileId;
        inv.drive_web_link = driveRes.webViewLink;
        inv.drive_sync_status = 'synced';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al subir a Drive';
        await supabase
          .from('invoices')
          .update({ drive_sync_status: 'error', drive_error: msg })
          .eq('id', inv.id);
        inv.drive_sync_status = 'error';
        inv.drive_error = msg;
      }
    }

    return inv;
  },

  retryInvoiceDriveSync: async (invoice: InvoiceRecord) => {
    const webhookUrl = await api.getDriveWebhookUrl();
    if (!webhookUrl) {
      throw new Error('Primero configurá la URL de Google Apps Script en el panel de Google Drive.');
    }
    if (!invoice.storage_path) {
      throw new Error('Esta factura no tiene archivo adjunto para enviar a Drive.');
    }

    const { data: blob, error: dlErr } = await supabase.storage
      .from(BUCKET_NAME)
      .download(invoice.storage_path);
    throwIfError(dlErr);
    if (!blob) throw new Error('No se pudo descargar el archivo desde Storage.');

    const prepared = await compressImageBlobIfLarge(blob, invoice.mime_type || 'application/pdf');
    const base64Data = await blobToBase64(prepared.blob);
    const cleanFileName = `${invoice.invoice_date}_${invoice.invoice_number.replace(/[^a-zA-Z0-9_-]/g, '_')}_${invoice.file_name || 'comprobante.pdf'}`;

    const driveRes = await sendFileToDriveWebhook({
      webhookUrl,
      fileName: cleanFileName,
      mimeType: prepared.mimeType,
      base64Data,
      invoiceDate: invoice.invoice_date
    });

    const { error: updErr } = await supabase
      .from('invoices')
      .update({
        drive_file_id: driveRes.fileId,
        drive_web_link: driveRes.webViewLink,
        drive_sync_status: 'synced',
        drive_error: ''
      })
      .eq('id', invoice.id);
    throwIfError(updErr);

    return driveRes;
  },

  updateInvoiceAccounting: async (
    id: number,
    patch: { accounting_status: AccountingStatus; accountant_notes: string }
  ) => {
    const { error } = await supabase
      .from('invoices')
      .update({
        accounting_status: patch.accounting_status,
        accountant_notes: patch.accountant_notes.trim(),
        updated_at: new Date().toISOString()
      })
      .eq('id', id);
    throwIfError(error);
    return { ok: true };
  },

  deleteInvoice: async (invoice: InvoiceRecord) => {
    if (invoice.storage_path) {
      await supabase.storage.from(BUCKET_NAME).remove([invoice.storage_path]);
    }
    const { error } = await supabase.from('invoices').delete().eq('id', invoice.id);
    throwIfError(error);
    return { ok: true };
  }
};
