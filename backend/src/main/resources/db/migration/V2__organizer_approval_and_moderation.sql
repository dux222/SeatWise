CREATE TABLE organizer_applications (
    id UUID PRIMARY KEY,
    applicant_id UUID NOT NULL UNIQUE REFERENCES app_users(id),
    organization_name VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES app_users(id),
    review_note VARCHAR(1000),
    CONSTRAINT ck_organizer_application_status CHECK (status IN ('PENDING','APPROVED','REJECTED'))
);
CREATE INDEX idx_organizer_applications_status_submitted ON organizer_applications(status, submitted_at);

ALTER TABLE events ADD COLUMN moderation_note VARCHAR(1000);

CREATE TABLE platform_audit_log (
    id UUID PRIMARY KEY,
    actor_id UUID NOT NULL REFERENCES app_users(id),
    action VARCHAR(40) NOT NULL,
    target_type VARCHAR(32) NOT NULL,
    target_id UUID NOT NULL,
    reason VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_platform_audit_log_created_at ON platform_audit_log(created_at DESC);
