-- D6 : ajout du rôle ADMIN, audit réservé au SUPER_ADMIN,
-- OPERATEUR conservé, AUDITEUR disponible uniquement sur demande explicite.

INSERT INTO roles (name, description, protected) VALUES
 ('ADMIN', 'Administration : comptes, configuration, supervision, modération', false)
ON CONFLICT (name) DO NOTHING;

-- ADMIN : tout l'exploitation sauf l'audit et la modification des rôles/permissions,
-- qui restent réservés au SUPER_ADMIN (évite toute escalade de privilèges).
INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code FROM roles r, permissions p
 WHERE r.name = 'ADMIN'
   AND p.code IN (
     'admin.users.read','admin.users.write','admin.roles.read',
     'admin.config.read','admin.config.write','admin.metrics.read',
     'admin.community.read','admin.community.write','admin.traffic.read','admin.privacy.read',
     'admin.tech.read','admin.tech.write','admin.simulation.read','admin.simulation.write')
ON CONFLICT DO NOTHING;

-- D6 : le journal d'audit n'est lisible que par le SUPER_ADMIN.
DELETE FROM role_permissions rp
 USING roles r
 WHERE rp.role_id = r.id
   AND rp.permission_code = 'admin.audit.read'
   AND r.name <> 'SUPER_ADMIN';

-- AUDITEUR n'est plus créé par défaut. Le rôle reste documenté et peut être créé
-- explicitement via POST /admin/roles (avec les permissions souhaitées, hors audit).
DELETE FROM roles r
 WHERE r.name = 'AUDITEUR'
   AND r.protected = false
   AND NOT EXISTS (SELECT 1 FROM admin_user_roles ur WHERE ur.role_id = r.id);
