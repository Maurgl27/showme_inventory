import { supabase } from './lib/supabase';
import type {
  Category,
  CategoryStat,
  InventoryItem,
  ItemAttachment,
  ItemDetail,
  ItemMovement,
  StatsResponse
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
    const [itemRes, attRes, movRes] = await Promise.all([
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
        .order('id', { ascending: false })
    ]);

    throwIfError(itemRes.error);
    throwIfError(attRes.error);
    throwIfError(movRes.error);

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
      movements: (movRes.data || []) as ItemMovement[]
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
        notes: String(payload.notes || '').trim()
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

    const updateObj: Record<string, unknown> = {};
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
      .select('*, items(description, category_name, unit, brand_model)')
      .order('is_resolved', { ascending: true })
      .order('movement_date', { ascending: false })
      .order('id', { ascending: false });

    throwIfError(error);

    return (data || []).map((m) => {
      const joined = m.items as
        | { description?: string; category_name?: string; unit?: string; brand_model?: string }
        | null;
      return {
        id: m.id,
        item_id: m.item_id,
        status_type: m.status_type,
        quantity: m.quantity,
        responsible: m.responsible,
        location: m.location,
        notes: m.notes,
        movement_date: m.movement_date,
        is_resolved: m.is_resolved,
        created_at: m.created_at,
        item_description: joined?.description || '',
        item_category: joined?.category_name || '',
        item_unit: joined?.unit || 'Unid.',
        item_brand_model: joined?.brand_model || ''
      };
    });
  },

  createMovement: async (payload: {
    item_id: string;
    status_type: string;
    quantity: number;
    responsible: string;
    location: string;
    notes: string;
    movement_date: string;
    update_item_status?: boolean;
  }): Promise<ItemMovement> => {
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('item_movements')
      .insert({
        item_id: payload.item_id,
        status_type: payload.status_type,
        quantity: Math.max(1, Number(payload.quantity || 1)),
        responsible: payload.responsible.trim(),
        location: payload.location.trim(),
        notes: payload.notes.trim(),
        movement_date: payload.movement_date,
        is_resolved: payload.status_type === 'Devuelto',
        created_by: user?.id ?? null
      })
      .select('*')
      .single();

    throwIfError(error);

    if (payload.update_item_status !== false) {
      const nextStatus = payload.location.trim()
        ? `${payload.status_type} - ${payload.location.trim()}`
        : payload.status_type;
      await supabase
        .from('items')
        .update({ location_status: nextStatus })
        .eq('id', payload.item_id);
    }

    return data as ItemMovement;
  },

  resolveMovement: async (id: number, restoreStatus?: string) => {
    const { data: mov, error: getErr } = await supabase
      .from('item_movements')
      .select('item_id')
      .eq('id', id)
      .single();
    throwIfError(getErr);

    const { error } = await supabase
      .from('item_movements')
      .update({ is_resolved: true })
      .eq('id', id);
    throwIfError(error);

    if (restoreStatus && mov?.item_id) {
      await supabase
        .from('items')
        .update({ location_status: restoreStatus })
        .eq('id', mov.item_id);
    }
    return { ok: true };
  },

  deleteMovement: async (id: number) => {
    const { error } = await supabase.from('item_movements').delete().eq('id', id);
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
      supabase.from('item_movements').select('status_type').eq('is_resolved', false)
    ]);

    throwIfError(itemsRes.error);
    throwIfError(movRes.error);

    const items = (itemsRes.data || []).map((i) => ({
      ...i,
      quantity: Number(i.quantity || 0),
      unit_cost_pyg: Number(i.unit_cost_pyg || 0),
      total_cost_pyg: Number(i.total_cost_pyg || 0)
    })) as InventoryItem[];

    const openMovements = movRes.data || [];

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
      topAssets
    };
  }
};
