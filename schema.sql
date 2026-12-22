BEGIN;

CREATE TABLE regions (
    code        varchar(10) PRIMARY KEY,
    name        varchar(30) NOT NULL,
    plate_color varchar(20) NOT NULL
);

CREATE TABLE users (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email       varchar(255) NOT NULL UNIQUE,
    login_id    varchar(30)  NOT NULL UNIQUE,
    password    varchar(255) NOT NULL,
    nickname    varchar(20),
    plate       varchar(20)  UNIQUE,
    region_code varchar(10)  REFERENCES regions(code),
    hobbies     text[],
    birth_year  smallint,
    created_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  varchar(255) NOT NULL UNIQUE,
    expires_at  timestamptz NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE devices (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    push_token  text NOT NULL UNIQUE,
    platform    varchar(10) NOT NULL CHECK (platform IN ('IOS', 'ANDROID')),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE places (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        varchar(100) NOT NULL,
    address     varchar(200),
    lat         double precision NOT NULL,
    lng         double precision NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_places_location ON places (lat, lng);
CREATE INDEX idx_places_name ON places (name);

CREATE TABLE spots (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    host_id      bigint NOT NULL REFERENCES users(id),
    category     varchar(20) NOT NULL,
    place_id     bigint NOT NULL REFERENCES places(id),
    starts_at    timestamptz NOT NULL,
    ends_at      timestamptz,
    title        varchar(50),
    max_people   smallint NOT NULL CHECK (max_people >= 2),
    min_age      smallint,
    max_age      smallint,
    description  text,
    auto_accept  boolean NOT NULL DEFAULT false,
    status       varchar(10) NOT NULL DEFAULT 'OPEN'
                 CHECK (status IN ('OPEN', 'FULL', 'CLOSED')),
    created_at   timestamptz NOT NULL DEFAULT now(),
    CHECK (min_age IS NULL OR max_age IS NULL OR min_age <= max_age)
);
CREATE INDEX idx_spots_place ON spots (place_id);
CREATE INDEX idx_spots_starts_at ON spots (starts_at);
CREATE UNIQUE INDEX uq_spots_active_host
    ON spots (host_id) WHERE status IN ('OPEN', 'FULL');

CREATE TABLE spot_requests (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spot_id     bigint NOT NULL REFERENCES spots(id) ON DELETE CASCADE,
    user_id     bigint NOT NULL REFERENCES users(id),
    status      varchar(10) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (spot_id, user_id)
);

CREATE TABLE chat_rooms (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type        varchar(10) NOT NULL CHECK (type IN ('GROUP', 'DIRECT')),
    spot_id     bigint REFERENCES spots(id),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE messages (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id     bigint NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    sender_id   bigint REFERENCES users(id),
    type        varchar(10) NOT NULL DEFAULT 'TEXT'
                CHECK (type IN ('TEXT', 'IMAGE', 'SYSTEM')),
    content     text,
    image_url   text,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_room ON messages (room_id, id);

CREATE TABLE chat_members (
    room_id              bigint NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    user_id              bigint NOT NULL REFERENCES users(id),
    last_read_message_id bigint REFERENCES messages(id),
    muted                boolean NOT NULL DEFAULT false,
    joined_at            timestamptz NOT NULL DEFAULT now(),
    left_at              timestamptz,
    PRIMARY KEY (room_id, user_id)
);

CREATE TABLE blocks (
    blocker_id  bigint NOT NULL REFERENCES users(id),
    blocked_id  bigint NOT NULL REFERENCES users(id),
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE reports (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_id      bigint NOT NULL REFERENCES users(id),
    target_user_id   bigint NOT NULL REFERENCES users(id),
    room_id          bigint REFERENCES chat_rooms(id),
    reason           varchar(20) NOT NULL
                     CHECK (reason IN ('SPAM', 'ABUSE', 'INAPPROPRIATE', 'ETC')),
    detail           text,
    created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE meetups (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id       bigint NOT NULL REFERENCES chat_rooms(id),
    spot_id       bigint REFERENCES spots(id),
    place_id      bigint NOT NULL REFERENCES places(id),
    category      varchar(20) NOT NULL,
    scheduled_at  timestamptz NOT NULL,
    ends_at       timestamptz,
    created_by    bigint NOT NULL REFERENCES users(id),
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE meetup_checkins (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meetup_id    bigint NOT NULL REFERENCES meetups(id) ON DELETE CASCADE,
    user_id      bigint NOT NULL REFERENCES users(id),
    verified_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (meetup_id, user_id)
);

CREATE TABLE friendships (
    user_a_id     bigint NOT NULL REFERENCES users(id),
    user_b_id     bigint NOT NULL REFERENCES users(id),
    meet_count    int NOT NULL DEFAULT 1,
    card_grade    varchar(10) NOT NULL DEFAULT 'COMMON'
                  CHECK (card_grade IN ('COMMON', 'SILVER', 'GOLD', 'LEGEND')),
    first_met_at  timestamptz NOT NULL DEFAULT now(),
    last_met_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_a_id, user_b_id),
    CHECK (user_a_id < user_b_id)
);

CREATE TABLE meet_logs (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id   bigint NOT NULL REFERENCES users(id),
    meetup_id   bigint REFERENCES meetups(id),
    place_id    bigint REFERENCES places(id),
    category    varchar(20),
    met_at      date NOT NULL,
    memo        text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (author_id, meetup_id)
);

CREATE TABLE meet_log_photos (
    id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    log_id  bigint NOT NULL REFERENCES meet_logs(id) ON DELETE CASCADE,
    url     text NOT NULL
);

CREATE TABLE meet_log_friends (
    log_id     bigint NOT NULL REFERENCES meet_logs(id) ON DELETE CASCADE,
    friend_id  bigint NOT NULL REFERENCES users(id),
    PRIMARY KEY (log_id, friend_id)
);

CREATE TABLE badges (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            varchar(30) NOT NULL UNIQUE,
    name            varchar(30) NOT NULL,
    condition_type  varchar(30) NOT NULL
);

CREATE TABLE badge_levels (
    badge_id   bigint NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
    level      smallint NOT NULL,
    threshold  int NOT NULL,
    PRIMARY KEY (badge_id, level)
);

CREATE TABLE user_badges (
    user_id      bigint NOT NULL REFERENCES users(id),
    badge_id     bigint NOT NULL REFERENCES badges(id),
    level        smallint NOT NULL DEFAULT 1,
    progress     int NOT NULL DEFAULT 0,
    acquired_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE cities (
  id         integer PRIMARY KEY,
  name       varchar(200) NOT NULL,
  state      varchar(3) NOT NULL,
  population integer NOT NULL DEFAULT 0
);
CREATE INDEX idx_cities_state ON cities (state);

CREATE TABLE password_resets (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash  varchar(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts   smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_password_resets_user ON password_resets (user_id);

COMMIT;