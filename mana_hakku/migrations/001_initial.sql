CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  mandal TEXT NOT NULL,
  village TEXT NOT NULL,
  supported INTEGER NOT NULL DEFAULT 0,
  UNIQUE(state, district, city, mandal, village)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  mfa_secret TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS residents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone_private TEXT NOT NULL,
  village_id TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  scope_village_id TEXT,
  PRIMARY KEY(user_id, role_id, scope_village_id),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(role_id) REFERENCES roles(id),
  FOREIGN KEY(scope_village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  csrf_token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  consent_type TEXT NOT NULL,
  version TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_json TEXT,
  after_json TEXT,
  authorization TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  village_id TEXT NOT NULL,
  citizen_id TEXT,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  assigned_role TEXT,
  assigned_user_id TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  phone_private TEXT,
  channel TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS request_events (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT,
  actor_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(request_id) REFERENCES requests(id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  village_id TEXT NOT NULL,
  citizen_id TEXT,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS board_posts (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  public_text TEXT NOT NULL,
  status TEXT NOT NULL,
  me_too_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY(request_id) REFERENCES requests(id)
);

CREATE TABLE IF NOT EXISTS sos_cases (
  id TEXT PRIMARY KEY,
  case_ref TEXT NOT NULL UNIQUE,
  citizen_id TEXT,
  village_id TEXT NOT NULL,
  status TEXT NOT NULL,
  private_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS emergency_requests (
  id TEXT PRIMARY KEY,
  case_ref TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL,
  citizen_id TEXT,
  village_id TEXT NOT NULL,
  location_json TEXT,
  incident_json TEXT,
  status TEXT NOT NULL,
  dispatch_provider_status TEXT NOT NULL DEFAULT 'not_configured',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS healthcare_centres (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  centre_id TEXT NOT NULL,
  citizen_id TEXT,
  appointment_date TEXT NOT NULL,
  appointment_time TEXT NOT NULL,
  status TEXT NOT NULL,
  reminder_state TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  FOREIGN KEY(centre_id) REFERENCES healthcare_centres(id)
);

CREATE TABLE IF NOT EXISTS education_cases (
  id TEXT PRIMARY KEY,
  case_ref TEXT NOT NULL UNIQUE,
  citizen_id TEXT,
  village_id TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  private_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS ratings (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL UNIQUE,
  official_id TEXT NOT NULL,
  citizen_id TEXT,
  stars INTEGER NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteer_assignments (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  department TEXT NOT NULL,
  lead_user_id TEXT,
  official_user_id TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(request_id) REFERENCES requests(id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  village_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL,
  published_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(village_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS performance_periods (
  id TEXT PRIMARY KEY,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  completed INTEGER NOT NULL,
  due INTEGER NOT NULL,
  score REAL NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS integration_status (
  id TEXT PRIMARY KEY,
  integration_name TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vcc_forms (
  id TEXT PRIMARY KEY,
  form_type TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  consent INTEGER NOT NULL,
  data_json TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vcc_calendar_events (
  id TEXT PRIMARY KEY,
  day_index INTEGER NOT NULL,
  title_te TEXT NOT NULL,
  title_en TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  location TEXT NOT NULL,
  responsible_official TEXT,
  status TEXT NOT NULL,
  source_type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS integration_requirements (
  provider_name TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  status TEXT NOT NULL,
  required_credentials TEXT NOT NULL,
  approval_owner TEXT NOT NULL,
  required_data_fields TEXT NOT NULL,
  consent_required INTEGER NOT NULL,
  retention TEXT NOT NULL,
  last_verified_at TEXT,
  verification_note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS integration_status_history (
  id TEXT PRIMARY KEY,
  provider_name TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT NOT NULL,
  actor_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(provider_name) REFERENCES integration_requirements(provider_name)
);

CREATE TABLE IF NOT EXISTS demo_drafts (
  id TEXT PRIMARY KEY,
  draft_type TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO roles (id, name) VALUES
  ('role-citizen', 'citizen'),
  ('role-assistant', 'mandal_assistant'),
  ('role-president', 'village_president'),
  ('role-official', 'designated_official'),
  ('role-volunteer', 'volunteer_lead'),
  ('role-healthcare', 'healthcare_management'),
  ('role-safeguarding', 'safeguarding_reviewer');

INSERT OR IGNORE INTO locations (
  id, state, district, city, mandal, village, supported
) VALUES (
  'brahmanatharla', 'Andhra Pradesh', 'Srikakulam', 'Palasa',
  'Palasa', 'Brahmanatharla', 1
);

INSERT OR IGNORE INTO integration_status (
  id, integration_name, status, updated_at
) VALUES
  ('int-aadhaar', 'aadhaar', 'not_configured', '2026-12-25T00:00:00Z'),
  ('int-otp', 'otp', 'not_configured', '2026-12-25T00:00:00Z'),
  ('int-ambulance', 'ambulance_dispatch', 'not_configured', '2026-12-25T00:00:00Z'),
  ('int-police', 'police_escalation', 'not_configured', '2026-12-25T00:00:00Z'),
  ('int-whatsapp', 'whatsapp', 'not_configured', '2026-12-25T00:00:00Z'),
  ('int-ai', 'ai_provider', 'not_configured', '2026-12-25T00:00:00Z');

INSERT OR IGNORE INTO vcc_calendar_events (
  id, day_index, title_te, title_en, start_time, end_time, location,
  responsible_official, status, source_type, created_at
) VALUES
  ('event-sun', 0, 'à°—à±à°°à°¾à°® à°¸à°­', 'Village meeting', '10:00', '12:00',
   'à°ªà°‚à°šà°¾à°¯à°¤à±€ à°­à°µà°¨à°‚', 'Village President', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-mon', 1, 'à°†à°°à±‹à°—à±à°¯ à°¶à°¿à°¬à°¿à°°à°‚', 'Health camp', '09:00', '13:00',
   'à°ªà±à°°à°¾à°¥à°®à°¿à°• à°†à°°à±‹à°—à±à°¯ à°•à±‡à°‚à°¦à±à°°à°‚', 'Healthcare Lead', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-tue', 2, 'à°°à±ˆà°¤à± à°¸à°®à°¾à°µà±‡à°¶à°‚', 'Farmer meeting', '16:00', '18:00',
   'à°—à±à°°à°¾à°® à°šà±Œà°•', 'Agriculture Volunteer', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-wed', 3, 'à°ªà°¾à° à°¶à°¾à°² à°­à°¦à±à°°à°¤à°¾ à°¸à°®à±€à°•à±à°·', 'School safety review', '11:00', '12:30',
   'à°ªà°¾à° à°¶à°¾à°²', 'Safeguarding Reviewer', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-thu', 4, 'à°®à°‚à°¡à°² à°•à°¾à°°à±à°¯à°¾à°²à°¯ à°ªà±à°°à°¾à°ªà±à°¯à°¤', 'Mandal office availability', '10:00', '14:00',
   'à°ªà°²à°¾à°¸ à°®à°‚à°¡à°² à°•à°¾à°°à±à°¯à°¾à°²à°¯à°‚', 'Mandal Assistant', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-fri', 5, 'à°ªà±à°°à°œà°¾ à°¸à°®à°¸à±à°¯à°² à°¸à°®à±€à°•à±à°·', 'Public grievance review', '15:00', '17:00',
   'à°—à±à°°à°¾à°® à°¸à°­à°¾ à°®à°‚à°¦à°¿à°°à°‚', 'Mandal Assistant', 'demo', 'demo', '2026-12-25T00:00:00Z'),
  ('event-sat', 6, 'à°¸à°¾à°®à°¾à°œà°¿à°• à°…à°­à°¿à°µà±ƒà°¦à±à°§à°¿ à°ªà°¨à±à°²à±', 'Community development work', '07:00', '10:00',
   'à°—à±à°°à°¾à°® à°®à°¾à°°à±à°—à°‚', 'Village Volunteer', 'demo', 'demo', '2026-12-25T00:00:00Z');

INSERT OR IGNORE INTO integration_requirements (
  provider_name, purpose, status, required_credentials, approval_owner,
  required_data_fields, consent_required, retention, last_verified_at,
  verification_note
) VALUES
  ('aadhaar_identity', 'Approved identity verification only', 'not_configured',
   'UIDAI-approved provider credentials and legal authorization',
   'Authorized platform operator + qualified legal review',
   '["consent","approved_verification_reference","verification_result","expiry","audit_reference"]',
   1, 'Minimum required period only; delete when legally permitted',
   NULL, 'No Aadhaar database or unofficial verification is implemented.'),
  ('otp_provider', 'Phone/email OTP verification', 'not_configured',
   'Approved OTP provider key and sender configuration',
   'Mandal Assistant + platform operator',
   '["phone_or_email","purpose","attempt_metadata","expiry","delivery_status"]',
   1, 'OTP and attempt metadata only for the approved retention period',
   NULL, 'No OTP provider is connected.'),
  ('ambulance_dispatch', 'Authorized ambulance request and dispatch', 'not_configured',
   'Approved dispatcher endpoint, account, callback secret and SLA',
   'Authorized emergency service administrator',
   '["consent","timestamp","location","incident_category","contact","request_reference"]',
   1, 'Emergency retention policy requires legal and service approval',
   NULL, 'No ambulance dispatch is live. Browser-only save is not dispatch.'),
  ('police_escalation', 'Authorized crime/legal escalation', 'not_configured',
   'Approved police/legal endpoint or verified submission channel',
   'Authorized safeguarding/legal administrator',
   '["incident_category","description","location","date_time","evidence_reference","contact","case_reference"]',
   1, 'Case-specific retention and disclosure policy required',
   NULL, 'Demo email composition is not a police complaint submission.'),
  ('hospital_management', 'Verified centre appointment management', 'not_configured',
   'Approved centre ID, API credentials and verified staff accounts',
   'Healthcare centre administrator',
   '["verified_centre_id","doctor_or_service","slot","patient_reference","consent","appointment_status"]',
   1, 'Healthcare retention and professional requirements apply',
   NULL, 'No hospital or doctor record is claimed verified.'),
  ('whatsapp', 'Approved citizen notifications', 'not_configured',
   'WhatsApp Business account, template IDs and approved sender',
   'Authorized communications administrator',
   '["opt_in","recipient_reference","template_id","language","delivery_status","provider_message_id"]',
   1, 'Only approved notification retention period',
   NULL, 'No WhatsApp notification is live.'),
  ('ai_provider', 'Bilingual assistant and administrative summaries', 'not_configured',
   'Approved AI provider credential and model configuration',
   'Platform operator + authorized human reviewer',
   '["prompt","language","purpose","consent","conversation_reference","provider_model","safety_state"]',
   1, 'Conversation retention only as approved by policy',
   NULL, 'No live AI provider is connected.'),
  ('government_notice', 'Verified government notice and schedule publishing', 'not_configured',
   'Approved government source credentials or verified data-feed agreement',
   'Authorized government liaison',
   '["source","notice_reference","publication_date","location","status","approval_reference"]',
   0, 'Public notice retention policy',
   NULL, 'No government notice feed is live.');
