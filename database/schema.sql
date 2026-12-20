-- Healthy Database Schema (MySQL 8.x / MariaDB 10.x compatible)

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  default_weight DECIMAL(14,2) NULL,
  target_weight DECIMAL(14,2) NULL,
  weight_unit VARCHAR(12) NOT NULL DEFAULT 'kg',
  height_cm DECIMAL(6,2) NULL,
  default_reasons TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  token_prefix VARCHAR(16) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  last_used_at DATETIME NULL,
  expires_at DATETIME NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_api_tokens_hash (token_hash),
  KEY idx_api_tokens_user_revoked (user_id, revoked_at),
  CONSTRAINT fk_api_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS planners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'heart-pulse',
  accent_color VARCHAR(20) NOT NULL DEFAULT 'emerald',
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  archived_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_planners_user_slug (user_id, slug),
  KEY idx_planners_user_active (user_id, archived_at, sort_order),
  CONSTRAINT fk_planners_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS planner_fields (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  planner_id BIGINT UNSIGNED NOT NULL,
  field_key VARCHAR(80) NOT NULL,
  label VARCHAR(120) NOT NULL,
  field_type ENUM('boolean','number','select','scale','duration','text') NOT NULL,
  unit VARCHAR(24) NULL,
  default_value VARCHAR(255) NULL,
  use_profile_default VARCHAR(40) NULL,
  use_last_value TINYINT(1) NOT NULL DEFAULT 1,
  step_size DECIMAL(10,4) NULL,
  quick_deltas TEXT NULL,
  target_value DECIMAL(14,4) NULL,
  target_direction ENUM('lower','higher','exact','none') NOT NULL DEFAULT 'none',
  target_band_min DECIMAL(14,4) NULL,
  target_band_max DECIMAL(14,4) NULL,
  weekly_target_days TINYINT UNSIGNED NULL,
  options_json TEXT NULL,
  group_name VARCHAR(40) NULL,
  show_on_today TINYINT(1) NOT NULL DEFAULT 1,
  chart_enabled TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  archived_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_planner_fields_key (planner_id, field_key),
  KEY idx_planner_fields_active (user_id, planner_id, archived_at, sort_order),
  CONSTRAINT fk_planner_fields_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_planner_fields_planner FOREIGN KEY (planner_id) REFERENCES planners (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS day_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  planner_id BIGINT UNSIGNED NOT NULL,
  log_date DATE NOT NULL,
  day_status ENUM('normal','sick','rest','travel') NOT NULL DEFAULT 'normal',
  reason VARCHAR(500) NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'web',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_day_logs_planner_date (planner_id, log_date),
  KEY idx_day_logs_user_planner_date (user_id, planner_id, log_date),
  CONSTRAINT fk_day_logs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_day_logs_planner FOREIGN KEY (planner_id) REFERENCES planners (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS field_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  planner_id BIGINT UNSIGNED NOT NULL,
  day_log_id BIGINT UNSIGNED NOT NULL,
  field_id BIGINT UNSIGNED NOT NULL,
  log_date DATE NOT NULL,
  value_bool TINYINT(1) NULL,
  value_num DECIMAL(14,4) NULL,
  value_text VARCHAR(500) NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'web',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_field_entries_day_field (day_log_id, field_id),
  KEY idx_field_entries_user_field_date (user_id, field_id, log_date),
  KEY idx_field_entries_user_planner_date (user_id, planner_id, log_date),
  CONSTRAINT fk_field_entries_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_field_entries_planner FOREIGN KEY (planner_id) REFERENCES planners (id) ON DELETE CASCADE,
  CONSTRAINT fk_field_entries_day_log FOREIGN KEY (day_log_id) REFERENCES day_logs (id) ON DELETE CASCADE,
  CONSTRAINT fk_field_entries_field FOREIGN KEY (field_id) REFERENCES planner_fields (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
