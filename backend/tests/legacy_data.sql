-- Loaded into an isolated database before the migration test.
INSERT INTO users (name, email, password, role)
VALUES ('Organizador legado', 'organizador-legado@example.com', 'fixture-only', 'ORGANIZER'),
       ('Cliente legado', 'cliente-legado@example.com', 'fixture-only', 'CLIENT');

INSERT INTO events (title, date, location, price, capacity, organizer_id)
SELECT 'Sessão anterior à migração', '2030-03-20 20:00:00', 'Sala original', 20, 1, id
FROM users WHERE email = 'organizador-legado@example.com';

SET @legacy_event_id = LAST_INSERT_ID();
INSERT INTO seats (event_id, seat_number, status) VALUES (@legacy_event_id, '1', 'SOLD');
SET @legacy_seat_id = LAST_INSERT_ID();

INSERT INTO tickets (ticket_code, qr_code_hash, status, event_id, user_id, seat_id)
SELECT 'LEGACY-MIGRATION-FIXTURE', 'fixture-only', 'VALID', @legacy_event_id, id, @legacy_seat_id
FROM users WHERE email = 'cliente-legado@example.com';
