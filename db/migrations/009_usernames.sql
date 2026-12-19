-- Public profiles: a user picks a username and gets mycountrylist.com/@username, and each
-- of their public lists gets mycountrylist.com/@username/<slug>.
--
-- Usernames are optional (existing users have none until they pick one), stored lower
-- case, unique across users. Format and reserved names are checked by lib/profiles.ts.
-- Slugs are unique per user. Lists get one when created; older lists get theirs when
-- their owner picks a username. /directory/<id> keeps working for every public list.

ALTER TABLE profiles ADD COLUMN username TEXT
  CHECK (username IS NULL OR (username = lower(username) AND length(username) BETWEEN 3 AND 30));
CREATE UNIQUE INDEX idx_profiles_username ON profiles(username) WHERE username IS NOT NULL;

ALTER TABLE country_lists ADD COLUMN slug TEXT
  CHECK (slug IS NULL OR (slug = lower(slug) AND length(slug) BETWEEN 1 AND 60));
CREATE UNIQUE INDEX idx_country_lists_slug ON country_lists(user_id, slug) WHERE slug IS NOT NULL;
