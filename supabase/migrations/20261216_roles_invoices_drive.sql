-- =============================================================================
-- SHOWMEWHERE E.A.S. — Migración: Roles (RBAC), Facturas y Config Google Drive
-- Ejecutar en Supabase SQL Editor:
-- https://supabase.com/dashboard/project/jgtftduclbpfkegibhpd/sql/new
-- =============================================================================

-- 1. User Profiles & Roles (RBAC)
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'tecnico' CHECK (role IN ('admin', 'tecnico', 'contador')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Migrar todos los usuarios existentes como 'admin' para no afectar la v1.0
INSERT INTO public.user_profiles (user_id, email, full_name, role)
SELECT id, COALESCE(email, ''), '', 'admin'
FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- Función segura para consultar el rol del usuario actual en políticas RLS
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_profiles WHERE user_id = (select auth.uid()) AND active = true),
    'tecnico'
  );
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

-- Trigger: crear perfil automáticamente cuando se agrega un usuario en Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, email, full_name, role)
  VALUES (NEW.id, COALESCE(NEW.email, ''), '', 'tecnico')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile or admins view all" ON public.user_profiles;
CREATE POLICY "Users can view own profile or admins view all"
  ON public.user_profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id OR public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Only admins can update user profiles" ON public.user_profiles;
CREATE POLICY "Only admins can update user profiles"
  ON public.user_profiles FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Only admins can insert user profiles" ON public.user_profiles;
CREATE POLICY "Only admins can insert user profiles"
  ON public.user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'admin');

-- 2. Módulo de Facturas y Comprobantes
CREATE TABLE IF NOT EXISTS public.invoices (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_number text NOT NULL,
  invoice_date date NOT NULL,
  supplier_name text NOT NULL,
  supplier_ruc text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Activo Fijo',
  original_currency text NOT NULL DEFAULT 'PYG',
  total_pyg bigint NOT NULL DEFAULT 0 CHECK (total_pyg >= 0),
  linked_item_id text REFERENCES public.items(id) ON DELETE SET NULL,
  file_name text NOT NULL DEFAULT '',
  storage_path text NOT NULL DEFAULT '',
  mime_type text NOT NULL DEFAULT '',
  drive_file_id text NOT NULL DEFAULT '',
  drive_web_link text NOT NULL DEFAULT '',
  drive_sync_status text NOT NULL DEFAULT 'not_configured'
    CHECK (drive_sync_status IN ('not_configured', 'pending', 'synced', 'error')),
  drive_error text NOT NULL DEFAULT '',
  accounting_status text NOT NULL DEFAULT 'Pendiente'
    CHECK (accounting_status IN ('Pendiente', 'Verificada', 'Observada')),
  accountant_notes text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_date ON public.invoices(invoice_date DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_linked_item ON public.invoices(linked_item_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(accounting_status);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated team can view invoices" ON public.invoices;
CREATE POLICY "Authenticated team can view invoices"
  ON public.invoices FOR SELECT
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Admin and tecnico can insert invoices" ON public.invoices;
CREATE POLICY "Admin and tecnico can insert invoices"
  ON public.invoices FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() IN ('admin', 'tecnico'));

DROP POLICY IF EXISTS "Admin and contador can update invoices" ON public.invoices;
CREATE POLICY "Admin and contador can update invoices"
  ON public.invoices FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'contador'))
  WITH CHECK (public.get_my_role() IN ('admin', 'contador'));

DROP POLICY IF EXISTS "Only admin can delete invoices" ON public.invoices;
CREATE POLICY "Only admin can delete invoices"
  ON public.invoices FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'admin');

-- 3. Configuración de Integraciones (URL de Google Apps Script para Drive)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read app settings" ON public.app_settings;
CREATE POLICY "Authenticated can read app settings"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Only admin can insert app settings" ON public.app_settings;
CREATE POLICY "Only admin can insert app settings"
  ON public.app_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Only admin can update app settings" ON public.app_settings;
CREATE POLICY "Only admin can update app settings"
  ON public.app_settings FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- 4. Reforzar RLS en items para proteger borrado (solo admin) y bloqueo de escritura al contador
DROP POLICY IF EXISTS "Authenticated team can insert items" ON public.items;
CREATE POLICY "Admin and tecnico can insert items"
  ON public.items FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() IN ('admin', 'tecnico'));

DROP POLICY IF EXISTS "Authenticated team can update items" ON public.items;
CREATE POLICY "Admin and tecnico can update items"
  ON public.items FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'tecnico'))
  WITH CHECK (public.get_my_role() IN ('admin', 'tecnico'));

DROP POLICY IF EXISTS "Authenticated team can delete items" ON public.items;
CREATE POLICY "Only admin can delete items"
  ON public.items FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'admin');

SELECT user_id, email, role FROM public.user_profiles;
