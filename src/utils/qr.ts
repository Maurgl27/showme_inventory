import type { InventoryItem } from '../types';

export type QrMode = 'offline' | 'wifi' | 'custom';

const MODE_KEY = 'sw_qr_mode';
const CUSTOM_URL_KEY = 'sw_qr_custom_url';

export function getSavedQrMode(): QrMode {
  const saved = localStorage.getItem(MODE_KEY);
  if (saved === 'offline' || saved === 'wifi' || saved === 'custom') return saved;
  return 'offline';
}

export function saveQrMode(mode: QrMode) {
  localStorage.setItem(MODE_KEY, mode);
}

export function getSavedCustomUrl(): string {
  return localStorage.getItem(CUSTOM_URL_KEY) || '';
}

export function saveCustomUrl(url: string) {
  localStorage.setItem(CUSTOM_URL_KEY, url);
}

export function buildQrPayload(
  item: Pick<
    InventoryItem,
    'id' | 'description' | 'brand_model' | 'category_name' | 'location_status'
  >,
  mode: QrMode,
  lanUrl: string,
  customUrl: string
): string {
  if (mode === 'wifi') {
    const base = (lanUrl || window.location.origin).replace(/\/+$/, '');
    return `${base}/?item=${encodeURIComponent(item.id)}`;
  }

  if (mode === 'custom') {
    const base = (customUrl.trim() || window.location.origin).replace(/\/+$/, '');
    return `${base}/?item=${encodeURIComponent(item.id)}`;
  }

  // Default: Offline plain-text patrimonial card (works without internet or server)
  return [
    'SHOWMEWHERE E.A.S. (RUC 80174669-8)',
    `Codigo: ${item.id}`,
    `Activo: ${item.description}`,
    `Marca/Mod: ${item.brand_model || 'S/D'}`,
    `Cat: ${item.category_name}`,
    `Estado: ${item.location_status}`
  ].join('\n');
}
