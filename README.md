# ShowMe Inventory (Online — Vercel + Supabase)

Aplicación web multiusuario de gestión de inventario patrimonial, control de movimientos, adjuntos privados y generación de etiquetas QR.

## Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS (listo para Vercel)
- **Backend / Datos:** Supabase (PostgreSQL con RLS, Auth y Storage privado)

## Variables de entorno requeridas
Configurar en `.env.local` (desarrollo) o en Vercel Project Settings → Environment Variables:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

## Ejecución local
```bash
npm install
npm run dev
```

## Compilación para producción
```bash
npm run build
```
