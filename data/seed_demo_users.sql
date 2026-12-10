-- DEVELOPMENT ONLY: links six Clerk test identities to local Stilo roles.
-- Do not import this file in production. Create matching identities in your Clerk instance first.
INSERT IGNORE INTO users (full_name, email, clerk_user_id, password_hash, email_verified, role) VALUES
('Demo Customer 1', 'customer1+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'user'),
('Demo Customer 2', 'customer2+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'user'),
('Demo Customer 3', 'customer3+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'user'),
('Demo Customer 4', 'customer4+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'user'),
('Demo Customer 5', 'customer5+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'user'),
('Demo Admin', 'admin+clerk_test@example.com', NULL, 'CLERK_ONLY_NO_PASSWORD', TRUE, 'admin');