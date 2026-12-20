export default function Privacy(){return <div className="legal"><h1>Privacy Policy</h1><p className="muted">Last updated: December 2026</p>
<h2>What we store</h2><ul><li>Account data if you sign up: email, display name, @handle (handled by Supabase Auth).</li>
<li>Your uploads: audio files, cover images and metadata (title, artist, album, genre, language, visibility, download setting).</li>
<li>Activity needed to run the service: likes, playlists, play/download counts, reports you send.</li>
<li>Guest data in your browser: a random guest key, guest likes/playlists/downloads (local storage on your device).</li></ul>
<h2>What we do not do</h2><p>No ads, no selling personal data, no tracking pixels for advertising. Audio is stored in Cloudflare R2 and served through expiring signed links; private tracks are only accessible to their owner.</p>
<h2>Public by your choice</h2><p>Public tracks, your display name and @handle are visible to everyone. Private tracks are not listed publicly.</p>
<h2>Your controls</h2><p>You can flip tracks public/private, toggle downloads, delete uploads, and delete playlists at any time. For account/data deletion requests, contact the owner via Instagram <a href="https://www.instagram.com/clutchy_fx/" target="_blank" rel="noreferrer">@clutchy_fx</a>.</p>
<h2>Processors</h2><p>Vercel (hosting), Supabase (database/auth) and Cloudflare R2 (file storage) process data on our behalf under their own privacy terms.</p></div>}
