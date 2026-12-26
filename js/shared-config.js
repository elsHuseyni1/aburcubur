/* =====================================================================
   MƏRKƏZİ SUPABASE VƏ MAĞAZA PROFİLLƏRİ KONFİQURASİYASI
   Bütün veb səhifələr (index, anbar, musteriler, diaqnostika) bu fayldan oxuyur.
   ===================================================================== */
const STORE_PROFILES = {
  'aburcubur': {
    id: 'aburcubur',
    name: 'Abur Çubur',
    email: '',
    url: 'https://zcjthobakvppowerkxmv.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjanRob2Jha3ZwcG93ZXJreG12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MTQyNzMsImV4cCI6MjEwNTI5MDI3M30.ZLaSVPvowhwv50cv6W6d8AFYmPpPZ7oS5eZAxZzHI1U'
  },
  'papatya2': {
    id: 'papatya2',
    name: 'Papatya 2',
    email: '',
    url: 'https://ijnbsuupwwyqohysrjlc.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqbmJzdXVwd3d5cW9oeXNyamxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MjA1NDUsImV4cCI6MjEwNTI5NjU0NX0.ZjiHo2gOzFdHHK4d7CXYfXrjDcwTyGG9oyQ-E6YtGKY'
  }
};

const DEFAULT_SUPABASE_URL = STORE_PROFILES['aburcubur'].url;
const DEFAULT_SUPABASE_KEY = STORE_PROFILES['aburcubur'].key;
