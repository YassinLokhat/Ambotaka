-- Lot 3 : retours utilisateurs (RM-65 à RM-67).
-- Table volontairement minimale : ni journal technique, ni coordonnée GPS, ni identifiant
-- d'installation. L'identifiant d'installation sert uniquement au quota, sous forme hachée,
-- dans une table séparée.

CREATE TABLE user_feedback (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category          text NOT NULL CHECK (category IN ('GPS_IMPRECIS','ITINERAIRE_INCORRECT','NAVIGATION','AUTRE')),
  description       text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 5000),
  status            text NOT NULL DEFAULT 'NOUVEAU' CHECK (status IN ('NOUVEAU','EN_COURS','RESOLU','REJETE')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  status_updated_at timestamptz,
  status_updated_by uuid
);

CREATE INDEX user_feedback_recent ON user_feedback (created_at DESC, id DESC);
CREATE INDEX user_feedback_status ON user_feedback (status, created_at DESC);
CREATE INDEX user_feedback_category ON user_feedback (category, created_at DESC);

-- Anti-abus sans conserver d'identifiant en clair : seules des empreintes SHA-256 sont stockées,
-- pour une fenêtre glissante. Elles ne sont jamais reliées à un retour.
CREATE TABLE feedback_rate_events (
  subject_hash text NOT NULL,
  at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_rate_events_lookup ON feedback_rate_events (subject_hash, at DESC);

INSERT INTO permissions (code, description) VALUES
 ('admin.feedback.read', 'Consulter et filtrer les retours utilisateurs'),
 ('admin.feedback.write', 'Modifier le statut des retours utilisateurs')
ON CONFLICT (code) DO NOTHING;

-- RM-70 : SUPER_ADMIN et ADMIN peuvent consulter et traiter les retours.
INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code
  FROM roles r
  JOIN permissions p ON p.code IN ('admin.feedback.read','admin.feedback.write')
 WHERE r.name IN ('SUPER_ADMIN','ADMIN')
ON CONFLICT DO NOTHING;

INSERT INTO system_parameters (key, value, description) VALUES
 ('feedback.maxPerWindow', '5', 'Retours maximum par installation sur la fenêtre anti-abus'),
 ('feedback.maxPerIpPerWindow', '100', 'Retours maximum par adresse IP sur la fenêtre anti-abus (NAT opérateur)'),
 ('feedback.windowMinutes', '60', 'Fenêtre glissante anti-abus des retours (minutes)'),
 ('feedback.maxDescriptionLength', '2000', 'Longueur maximale d''une description de retour'),
 ('feedback.retentionDays', '365', 'Conservation des retours utilisateurs avant purge automatique (jours)')
ON CONFLICT (key) DO NOTHING;
