import { buatPenangan } from '../server/http.js';
import { susunApi } from '../server/komposisi.js';

// Satu endpoint JSON: POST /api  { aksi, data }  (+ header Authorization: Bearer <token>)
export default buatPenangan(susunApi);
