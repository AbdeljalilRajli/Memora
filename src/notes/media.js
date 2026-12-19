import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../lib/supabaseClient';

// Images and voice notes live in the public "note-media" bucket under <user id>/<random id>.<ext>.
// The bucket and its rules come from supabase/migrations/20261218000300_tags_versions_media.sql.
const BUCKET = 'note-media';

const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const AUDIO_TYPES = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_AUDIO = 25 * 1024 * 1024;

export const isImageFile = (file) => Boolean(file && IMAGE_TYPES[file.type]);

function baseType(type) {
  return String(type || '').split(';')[0].trim().toLowerCase();
}

export async function uploadMedia(file, userId) {
  if (!userId) throw new Error('Sign in to add files');
  const { data: auth } = await supabase.auth.getSession();
  if (auth.session?.user?.is_anonymous) throw new Error('Images and voice clips need a free account, so they are off in the demo');
  const type = baseType(file.type);
  const ext = IMAGE_TYPES[type] || AUDIO_TYPES[type];
  if (!ext) throw new Error('Use a PNG, JPG, GIF or WebP image, or a WebM, Ogg, MP4, MP3 or WAV recording');
  const max = IMAGE_TYPES[type] ? MAX_IMAGE : MAX_AUDIO;
  if (file.size > max) throw new Error(`That file is over ${Math.round(max / 1024 / 1024)} MB`);

  const path = `${userId}/${uuidv4()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) {
    console.error('Upload failed:', error);
    if (/bucket not found/i.test(error.message || '')) throw new Error('File storage is not set up yet. Run the latest SQL migration');
    throw new Error('Could not upload the file. Try again');
  }
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
