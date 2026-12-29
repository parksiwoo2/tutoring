CREATE TABLE IF NOT EXISTS users (
 id text PRIMARY KEY, daily_goal_minutes integer NOT NULL DEFAULT 20 CHECK(daily_goal_minutes>0), vocal_range jsonb
);
CREATE TABLE IF NOT EXISTS songs (id text PRIMARY KEY,title text NOT NULL,artist text NOT NULL,current_version text NOT NULL);
CREATE TABLE IF NOT EXISTS tracks (
 song_id text REFERENCES songs, version text NOT NULL, filename text NOT NULL, duration_ms integer NOT NULL CHECK(duration_ms>0),
 PRIMARY KEY(song_id,version)
);
CREATE TABLE IF NOT EXISTS recordings (
 id uuid PRIMARY KEY,user_id text NOT NULL REFERENCES users,client_id text NOT NULL,song_id text NOT NULL,version text NOT NULL,
 mode text NOT NULL CHECK(mode IN ('instrument','vocal')), instrument text,recorded_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 duration_ms integer NOT NULL CHECK(duration_ms>0),offset_ms integer NOT NULL CHECK(offset_ms BETWEEN 0 AND duration_ms),
 mime text NOT NULL,fingerprint text NOT NULL, UNIQUE(user_id,client_id), FOREIGN KEY(song_id,version) REFERENCES tracks(song_id,version)
);
CREATE INDEX IF NOT EXISTS recordings_history ON recordings(user_id,recorded_at DESC);
CREATE TABLE IF NOT EXISTS evaluations (
 recording_id uuid PRIMARY KEY REFERENCES recordings ON DELETE CASCADE,status text NOT NULL DEFAULT 'not_requested'
 CHECK(status IN ('not_requested','queued','processing','completed','failed')),score integer CHECK(score BETWEEN 0 AND 100),feedback jsonb,
 CHECK ((status='completed' AND score IS NOT NULL AND feedback IS NOT NULL) OR (status<>'completed' AND score IS NULL AND feedback IS NULL))
);
CREATE TABLE IF NOT EXISTS lessons(id text PRIMARY KEY,title text NOT NULL,mode text NOT NULL,level text NOT NULL,minutes integer NOT NULL,description text NOT NULL,steps text[] NOT NULL);
CREATE TABLE IF NOT EXISTS completions(user_id text REFERENCES users,lesson_id text REFERENCES lessons,completed boolean NOT NULL, PRIMARY KEY(user_id,lesson_id));
