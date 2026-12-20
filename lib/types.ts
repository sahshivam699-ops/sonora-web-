export type Track = {
  id: string; title: string; artist: string; album: string | null; genre: string | null;
  language: string | null; duration_sec: number | null; visibility: 'public' | 'private';
  downloads_allowed: boolean; status: string; play_count: number; download_count: number;
  like_count: number; created_at: string; owner_id: string | null;
  uploader_name: string; uploader_handle: string; source: string;
  licence: string | null; licence_url: string | null; cover_url: string | null;
  liked?: boolean;
};
export type Profile = { id: string; display_name: string; handle: string; role: string; bio: string | null };
export type Playlist = { id: string; name: string; description: string | null; track_ids: string[]; local?: boolean };
export const fmtTime = (s?: number | null) => !s && s !== 0 ? '--:--' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const gradientFor = (seed: string) => {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg,hsl(${h} 70% 38%),hsl(${(h + 70) % 360} 75% 22%))`;
};
