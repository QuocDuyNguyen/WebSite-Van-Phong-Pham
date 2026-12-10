ALTER TABLE users
    ADD COLUMN clerk_user_id VARCHAR(100) NULL,
    ADD UNIQUE KEY uk_users_clerk_user_id (clerk_user_id);
