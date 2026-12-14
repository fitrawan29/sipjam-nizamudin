import React from 'react';
import { getGoogleDriveThumbnailUrl } from './imageUrl';

export type AvatarCategory = 'pria' | 'wanita' | 'hijab' | 'profesi';

export interface AvatarItem {
  id: string;
  name: string;
  category: AvatarCategory;
  gradient: string;
  accent: string;
  svg: (className?: string) => React.ReactNode;
}

interface PortraitConfig {
  bg: string;
  ring: string;
  skin: string;
  headwear?: 'none' | 'hijab' | 'hijab-syari' | 'hijab-pashmina' | 'peci' | 'cap' | 'scout-hat';
  headwearColor?: string;
  headwearInner?: string;
  hairStyle?: 'short-part' | 'slick' | 'spiky' | 'curly' | 'senior' | 'bun' | 'bob' | 'ponytail' | 'wavy' | 'pixie' | 'none';
  hairColor?: string;
  glasses?: 'none' | 'round' | 'square' | 'half' | 'cat-eye';
  glassesColor?: string;
  facialHair?: 'none' | 'mustache' | 'goatee' | 'beard';
  expression?: 'smile' | 'big-smile' | 'warm' | 'calm';
  blush?: boolean;
  outfit: 'suit-tie' | 'batik' | 'lab-coat' | 'sport' | 'blazer' | 'cardigan' | 'hoodie' | 'scout' | 'shirt' | 'hijab-drape';
  outfitColor: string;
  tieOrAccent?: string;
  accessory?: 'none' | 'brooch-gold' | 'brooch-pearl' | 'brooch-flower' | 'whistle' | 'pen-pocket' | 'book-pin' | 'music-pin' | 'palette-pin' | 'heart-pin' | 'star-pin';
}

function renderPortrait(cfg: PortraitConfig, cls = 'w-full h-full'): React.ReactNode {
  const isHijab = cfg.headwear === 'hijab' || cfg.headwear === 'hijab-syari' || cfg.headwear === 'hijab-pashmina';
  const hwColor = cfg.headwearColor || '#1D4ED8';
  const hwInner = cfg.headwearInner || '#3B82F6';
  const hairColor = cfg.hairColor || '#1E293B';
  const glassesColor = cfg.glassesColor || '#1E293B';
  const accent = cfg.tieOrAccent || '#2563EB';

  return (
    <svg className={cls} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={`clip-${cfg.bg.replace('#', '')}-${cfg.outfitColor.replace('#', '')}`}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>

      {/* Circular pastel backdrop */}
      <circle cx="50" cy="50" r="47" fill={cfg.bg} stroke={cfg.ring} strokeWidth="3.5" />

      <g clipPath={`url(#clip-${cfg.bg.replace('#', '')}-${cfg.outfitColor.replace('#', '')})`}>
        {/* Back Hair Layers for Non-Hijab Women */}
        {!isHijab && cfg.hairStyle === 'bun' && (
          <circle cx="50" cy="18" r="11" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'ponytail' && (
          <path d="M68 34C78 34 82 48 76 62C72 56 70 48 66 44Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'bob' && (
          <path d="M24 44C24 22 35 16 50 16C65 16 76 22 76 44L74 62C69 65 65 62 65 56H35C35 62 31 65 26 62L24 44Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'wavy' && (
          <path d="M23 46C23 22 35 15 50 15C65 15 77 22 77 46C79 58 76 68 71 72H29C24 68 21 58 23 46Z" fill={hairColor} />
        )}

        {/* Hijab Outer Drape */}
        {isHijab && (
          <>
            <path
              d={
                cfg.headwear === 'hijab-syari'
                  ? 'M18 72C18 35 30 16 50 16C70 16 82 35 82 72L85 96H15L18 72Z'
                  : 'M22 65C22 34 33 17 50 17C67 17 78 34 78 65C78 82 68 92 50 92C32 92 22 82 22 65Z'
              }
              fill={hwColor}
            />
            {cfg.headwear === 'hijab-pashmina' && (
              <path d="M24 66C32 76 46 80 68 73L75 94H22L24 66Z" fill={hwInner} opacity="0.88" />
            )}
            <path d="M30 46C30 29 38 23 50 23C62 23 70 29 70 46C70 59 62 67 50 67C38 67 30 59 30 46Z" fill={hwInner} />
          </>
        )}

        {/* Outfit / Shoulders */}
        {cfg.outfit !== 'hijab-drape' && (
          <>
            <path d="M18 96C18 74 32 67 50 67C68 67 82 74 82 96Z" fill={cfg.outfitColor} />
            {/* Neck */}
            <rect x="44" y="61" width="12" height="10" rx="4" fill={cfg.skin} />
          </>
        )}

        {/* Outfit Details */}
        {cfg.outfit === 'suit-tie' && (
          <>
            <polygon points="50,68 42,96 58,96" fill="#FFFFFF" />
            <polygon points="50,71 47,83 50,91 53,83" fill={accent} />
            <path d="M40 68L45 78L42 81" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.5" />
            <path d="M60 68L55 78L58 81" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.5" />
          </>
        )}
        {cfg.outfit === 'batik' && (
          <>
            <path d="M44 68L50 76L56 68" stroke="#FFFFFF" strokeWidth="2" fill="none" />
            <circle cx="35" cy="82" r="2.2" fill={accent} opacity="0.85" />
            <circle cx="65" cy="82" r="2.2" fill={accent} opacity="0.85" />
            <circle cx="42" cy="89" r="2" fill={accent} opacity="0.7" />
            <circle cx="58" cy="89" r="2" fill={accent} opacity="0.7" />
            <path d="M50 76V96" stroke={accent} strokeWidth="1.5" opacity="0.7" />
          </>
        )}
        {cfg.outfit === 'lab-coat' && (
          <>
            <polygon points="50,68 42,96 58,96" fill={accent} />
            <path d="M39 68L45 84L42 96" stroke="#CBD5E1" strokeWidth="2" fill="none" />
            <path d="M61 68L55 84L58 96" stroke="#CBD5E1" strokeWidth="2" fill="none" />
          </>
        )}
        {cfg.outfit === 'sport' && (
          <>
            <path d="M42 68L50 77L58 68" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
            <path d="M50 77V96" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M27 78L33 96" stroke={accent} strokeWidth="3.5" />
            <path d="M73 78L67 96" stroke={accent} strokeWidth="3.5" />
          </>
        )}
        {cfg.outfit === 'blazer' && (
          <>
            <polygon points="50,70 43,96 57,96" fill="#FFFFFF" />
            <path d="M41 68L47 82" stroke={accent} strokeWidth="2" />
            <path d="M59 68L53 82" stroke={accent} strokeWidth="2" />
          </>
        )}
        {cfg.outfit === 'cardigan' && (
          <>
            <polygon points="50,69 42,96 58,96" fill="#FFFFFF" />
            <circle cx="43" cy="82" r="1.6" fill={accent} />
            <circle cx="43" cy="89" r="1.6" fill={accent} />
          </>
        )}
        {cfg.outfit === 'hoodie' && (
          <>
            <path d="M42 69C45 75 55 75 58 69" stroke={accent} strokeWidth="2.5" fill="none" />
            <path d="M45 73V84" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M55 73V84" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {cfg.outfit === 'scout' && (
          <>
            <polygon points="50,68 41,82 50,86 59,82" fill="#DC2626" />
            <polygon points="50,68 44,78 50,81 56,78" fill="#FFFFFF" />
            <circle cx="50" cy="79" r="2.5" fill="#F59E0B" />
          </>
        )}
        {cfg.outfit === 'shirt' && (
          <>
            <path d="M43 68L50 75L57 68" stroke="#FFFFFF" strokeWidth="2" fill="none" />
            <path d="M50 75V96" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.65" />
            <circle cx="50" cy="82" r="1.4" fill="#FFFFFF" />
            <circle cx="50" cy="89" r="1.4" fill="#FFFFFF" />
          </>
        )}

        {/* Ears (non-hijab) */}
        {!isHijab && (
          <>
            <circle cx="29" cy="48" r="4.2" fill={cfg.skin} />
            <circle cx="71" cy="48" r="4.2" fill={cfg.skin} />
          </>
        )}

        {/* Face */}
        {isHijab ? (
          <ellipse cx="50" cy="47" rx="15.5" ry="18.5" fill={cfg.skin} />
        ) : (
          <circle cx="50" cy="46" r="20.5" fill={cfg.skin} />
        )}

        {/* Hair Front Layers (non-hijab) */}
        {!isHijab && cfg.hairStyle === 'short-part' && (
          <path d="M29 41C29 25 38 19 50 19C62 19 71 25 71 41C68 31 61 27 52 27C44 27 39 30 35 33C32 35 30 38 29 41Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'slick' && (
          <path d="M29 39C29 23 39 17 51 17C64 17 71 24 71 39C66 28 58 25 49 25C40 25 33 29 29 39Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'spiky' && (
          <path d="M29 38C29 26 35 18 42 19L46 14L52 19L59 15L63 21C69 24 71 31 71 38C66 28 58 25 50 25C42 25 34 28 29 38Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'curly' && (
          <g fill={hairColor}>
            <circle cx="35" cy="28" r="6" />
            <circle cx="43" cy="23" r="6.5" />
            <circle cx="52" cy="22" r="6.5" />
            <circle cx="60" cy="25" r="6" />
            <circle cx="66" cy="31" r="5.5" />
            <circle cx="31" cy="35" r="4.5" />
          </g>
        )}
        {!isHijab && cfg.hairStyle === 'senior' && (
          <path d="M29 43C29 26 37 21 50 21C63 21 71 26 71 43C68 33 61 29 50 29C39 29 32 33 29 43Z" fill={hairColor} />
        )}
        {!isHijab && (cfg.hairStyle === 'bun' || cfg.hairStyle === 'ponytail' || cfg.hairStyle === 'bob' || cfg.hairStyle === 'wavy') && (
          <path d="M29 42C29 25 38 19 50 19C62 19 71 25 71 42C66 31 58 27 50 27C42 27 34 31 29 42Z" fill={hairColor} />
        )}
        {!isHijab && cfg.hairStyle === 'pixie' && (
          <path d="M29 41C29 23 39 18 52 18C63 18 71 25 71 40C65 30 57 27 47 28C39 29 33 34 29 41Z" fill={hairColor} />
        )}

        {/* Headwear: Peci / Cap / Scout Hat */}
        {cfg.headwear === 'peci' && (
          <path d="M30 33C31 20 38 16 50 16C62 16 69 20 70 33C64 31 57 30 50 30C43 30 36 31 30 33Z" fill={hwColor} />
        )}
        {cfg.headwear === 'cap' && (
          <>
            <path d="M30 33C31 20 39 16 50 16C61 16 69 20 70 33Z" fill={hwColor} />
            <path d="M28 33C36 29 64 29 76 34C68 36 38 36 28 33Z" fill={hwInner} />
          </>
        )}
        {cfg.headwear === 'scout-hat' && (
          <>
            <path d="M34 30L42 17H58L66 30Z" fill={hwColor} />
            <rect x="24" y="29" width="52" height="4.5" rx="2.2" fill={hwInner} />
          </>
        )}

        {/* Eyebrows */}
        <path d="M39 40.5C41 39.2 44 39.2 46 40.2" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M54 40.2C56 39.2 59 39.2 61 40.5" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />

        {/* Eyes */}
        <circle cx="42.5" cy="45.5" r="2.3" fill="#0F172A" />
        <circle cx="57.5" cy="45.5" r="2.3" fill="#0F172A" />
        <circle cx="43.2" cy="44.8" r="0.7" fill="#FFFFFF" />
        <circle cx="58.2" cy="44.8" r="0.7" fill="#FFFFFF" />

        {/* Glasses */}
        {cfg.glasses === 'round' && (
          <g stroke={glassesColor} strokeWidth="2.1" fill="none">
            <circle cx="42.5" cy="45.5" r="6" />
            <circle cx="57.5" cy="45.5" r="6" />
            <path d="M48.5 45.5H51.5" />
          </g>
        )}
        {cfg.glasses === 'square' && (
          <g stroke={glassesColor} strokeWidth="2" fill="none">
            <rect x="36" y="41" width="12.5" height="9" rx="2.5" />
            <rect x="51.5" y="41" width="12.5" height="9" rx="2.5" />
            <path d="M48.5 45H51.5" />
          </g>
        )}
        {cfg.glasses === 'half' && (
          <g stroke={glassesColor} strokeWidth="2" fill="none">
            <path d="M36 42.5H48.5" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M51.5 42.5H64" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M37 43V47.5C37 49 39 50 42.5 50C46 50 48 49 48 47.5V43" strokeWidth="1.3" opacity="0.7" />
            <path d="M52 43V47.5C52 49 54 50 57.5 50C61 50 63 49 63 47.5V43" strokeWidth="1.3" opacity="0.7" />
            <path d="M48.5 43.5H51.5" />
          </g>
        )}
        {cfg.glasses === 'cat-eye' && (
          <g stroke={glassesColor} strokeWidth="2" fill="none">
            <path d="M35.5 43C38 41.5 46 42 48.5 44C48.5 48.5 45.5 50.5 42 50.5C38 50.5 35.5 47.5 35.5 43Z" />
            <path d="M64.5 43C62 41.5 54 42 51.5 44C51.5 48.5 54.5 50.5 58 50.5C62 50.5 64.5 47.5 64.5 43Z" />
            <path d="M48.5 44.5H51.5" />
          </g>
        )}

        {/* Blush */}
        {cfg.blush && (
          <>
            <circle cx="38" cy="52" r="2.8" fill="#FDA4AF" opacity="0.55" />
            <circle cx="62" cy="52" r="2.8" fill="#FDA4AF" opacity="0.55" />
          </>
        )}

        {/* Facial Hair */}
        {cfg.facialHair === 'mustache' && (
          <path d="M42 53.5C45.5 51.5 48.5 53 50 53.5C51.5 53 54.5 51.5 58 53.5C55 55.5 45 55.5 42 53.5Z" fill={hairColor} />
        )}
        {cfg.facialHair === 'goatee' && (
          <path d="M46 61C48 65 52 65 54 61C52 62.8 48 62.8 46 61Z" fill={hairColor} />
        )}
        {cfg.facialHair === 'beard' && (
          <path d="M35 53C36 62 42 66 50 66C58 66 64 62 65 53C61 58 56 60 50 60C44 60 39 58 35 53Z" fill={hairColor} opacity="0.85" />
        )}

        {/* Mouth / Expression */}
        {cfg.expression === 'big-smile' ? (
          <>
            <path d="M43 54C45.5 60.5 54.5 60.5 57 54Z" fill="#DC2626" />
            <path d="M44.5 55H55.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : cfg.expression === 'warm' ? (
          <path d="M44.5 55.5C47 58.5 53 58.5 55.5 55.5" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" />
        ) : cfg.expression === 'calm' ? (
          <path d="M46 56C48 57.5 52 57.5 54 56" stroke="#9A3412" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M44 55.5C46.5 59 53.5 59 56 55.5" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
        )}

        {/* Accessories / Pins */}
        {cfg.accessory === 'brooch-gold' && (
          <polygon points="50,70 54,75 50,80 46,75" fill="#FDE047" stroke="#B45309" strokeWidth="1.2" />
        )}
        {cfg.accessory === 'brooch-pearl' && (
          <circle cx="50" cy="74" r="3.6" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.2" />
        )}
        {cfg.accessory === 'brooch-flower' && (
          <g>
            <circle cx="50" cy="74" r="4" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.4" />
            <circle cx="50" cy="74" r="1.5" fill="#F59E0B" />
          </g>
        )}
        {cfg.accessory === 'whistle' && (
          <g>
            <path d="M44 68L50 82L56 68" stroke="#F8FAFC" strokeWidth="1.5" fill="none" />
            <rect x="47" y="81" width="6" height="4" rx="1.5" fill="#FBBF24" />
          </g>
        )}
        {cfg.accessory === 'pen-pocket' && (
          <g>
            <rect x="59" y="77" width="8" height="9" rx="1.5" fill="#FFFFFF" opacity="0.25" />
            <path d="M62 74V80" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M65 75V80" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
        {cfg.accessory === 'book-pin' && (
          <rect x="58" y="76" width="8" height="7" rx="1.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.1" />
        )}
        {cfg.accessory === 'music-pin' && (
          <circle cx="62" cy="79" r="3.8" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.2" />
        )}
        {cfg.accessory === 'palette-pin' && (
          <circle cx="62" cy="79" r="4" fill="#FB923C" stroke="#FFFFFF" strokeWidth="1.2" />
        )}
        {cfg.accessory === 'heart-pin' && (
          <circle cx="62" cy="79" r="3.8" fill="#FB7185" stroke="#FFFFFF" strokeWidth="1.2" />
        )}
        {cfg.accessory === 'star-pin' && (
          <circle cx="62" cy="79" r="3.8" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.2" />
        )}
      </g>
    </svg>
  );
}

const makeAvatar = (
  id: string,
  name: string,
  category: AvatarCategory,
  gradient: string,
  accent: string,
  cfg: PortraitConfig
): AvatarItem => ({
  id,
  name,
  category,
  gradient,
  accent,
  svg: (cls = 'w-full h-full') => renderPortrait(cfg, cls),
});

export const AVATAR_LIST: AvatarItem[] = [
  // =========================================================================
  // 1-12: Legacy IDs preserved for backward compatibility
  // =========================================================================
  makeAvatar('avatar_1', 'Pak Guru Kacamata Biru', 'pria', 'from-blue-500 to-sky-600', '#2563EB', {
    bg: '#DBEAFE', ring: '#3B82F6', skin: '#FDE68A', hairStyle: 'short-part', hairColor: '#1E293B',
    glasses: 'round', glassesColor: '#1D4ED8', expression: 'smile', outfit: 'suit-tie', outfitColor: '#2563EB', tieOrAccent: '#DC2626',
  }),
  makeAvatar('avatar_2', 'Ibu Guru Hijab Biru Langit', 'hijab', 'from-sky-500 to-blue-600', '#0284C7', {
    bg: '#E0F2FE', ring: '#0284C7', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#0369A1', headwearInner: '#38BDF8',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#0369A1', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_3', 'Pak Guru Dasi Hijau', 'pria', 'from-emerald-500 to-teal-600', '#10B981', {
    bg: '#ECFDF5', ring: '#10B981', skin: '#FED7AA', hairStyle: 'slick', hairColor: '#334155',
    expression: 'smile', outfit: 'suit-tie', outfitColor: '#065F46', tieOrAccent: '#10B981',
  }),
  makeAvatar('avatar_4', 'Ibu Guru Hijab Oranye', 'hijab', 'from-orange-500 to-amber-600', '#F97316', {
    bg: '#FFF7ED', ring: '#F97316', skin: '#FED7AA', headwear: 'hijab', headwearColor: '#EA580C', headwearInner: '#FB923C',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#EA580C', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_5', 'Pak Guru Jas Marun', 'pria', 'from-rose-500 to-red-700', '#E11D48', {
    bg: '#FFE4E6', ring: '#E11D48', skin: '#FDE68A', hairStyle: 'short-part', hairColor: '#18181B',
    facialHair: 'mustache', expression: 'calm', outfit: 'suit-tie', outfitColor: '#881337', tieOrAccent: '#18181B',
  }),
  makeAvatar('avatar_6', 'Ibu Guru Kacamata Cyan', 'wanita', 'from-cyan-500 to-blue-600', '#06B6D4', {
    bg: '#ECFEFF', ring: '#06B6D4', skin: '#FDE68A', hairStyle: 'bun', hairColor: '#451A03',
    glasses: 'round', glassesColor: '#0891B2', expression: 'warm', blush: true, outfit: 'blazer', outfitColor: '#0891B2', tieOrAccent: '#22D3EE',
  }),
  makeAvatar('avatar_7', 'Pak Guru Ceria Dasi Kuning', 'pria', 'from-amber-400 to-yellow-600', '#F59E0B', {
    bg: '#FEF3C7', ring: '#F59E0B', skin: '#FDE68A', hairStyle: 'slick', hairColor: '#292524',
    expression: 'big-smile', outfit: 'suit-tie', outfitColor: '#1E293B', tieOrAccent: '#F59E0B',
  }),
  makeAvatar('avatar_8', 'Ibu Guru Hijab Tosca', 'hijab', 'from-teal-400 to-emerald-600', '#14B8A6', {
    bg: '#CCFBF1', ring: '#14B8A6', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#0F766E', headwearInner: '#14B8A6',
    glasses: 'round', glassesColor: '#115E59', expression: 'warm', outfit: 'hijab-drape', outfitColor: '#0F766E',
  }),
  makeAvatar('avatar_9', 'Pak Guru Senior Akademis', 'pria', 'from-slate-500 to-zinc-700', '#64748B', {
    bg: '#F1F5F9', ring: '#64748B', skin: '#FED7AA', hairStyle: 'senior', hairColor: '#94A3B8',
    facialHair: 'goatee', glasses: 'square', glassesColor: '#334155', expression: 'calm', outfit: 'suit-tie', outfitColor: '#334155', tieOrAccent: '#64748B',
  }),
  makeAvatar('avatar_10', 'Kepala Sekolah / Pimpinan', 'profesi', 'from-amber-600 to-yellow-700', '#D97706', {
    bg: '#FEF3C7', ring: '#D97706', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#B45309', headwearInner: '#D97706',
    expression: 'warm', outfit: 'hijab-drape', outfitColor: '#B45309', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_11', 'Guru IT Modern Tech', 'profesi', 'from-blue-600 to-cyan-600', '#2563EB', {
    bg: '#EFF6FF', ring: '#2563EB', skin: '#FDE68A', hairStyle: 'spiky', hairColor: '#0F172A',
    glasses: 'round', glassesColor: '#1D4ED8', expression: 'smile', outfit: 'hoodie', outfitColor: '#1E3A8A', tieOrAccent: '#38BDF8',
  }),
  makeAvatar('avatar_12', 'Ibu Guru Hijab Mawar', 'hijab', 'from-rose-400 to-pink-600', '#FB7185', {
    bg: '#FFF1F2', ring: '#FB7185', skin: '#FED7AA', headwear: 'hijab', headwearColor: '#BE123C', headwearInner: '#FB7185',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#BE123C', accessory: 'brooch-flower',
  }),

  // =========================================================================
  // 13-19: Tambahan Guru Pria (Total 12 Pria)
  // =========================================================================
  makeAvatar('avatar_13', 'Pak Guru Berpeci Hitam', 'pria', 'from-slate-600 to-slate-800', '#334155', {
    bg: '#F1F5F9', ring: '#475569', skin: '#E6B88A', headwear: 'peci', headwearColor: '#0F172A',
    expression: 'smile', outfit: 'batik', outfitColor: '#1E3A8A', tieOrAccent: '#93C5FD',
  }),
  makeAvatar('avatar_14', 'Pak Guru Batik Nusantara', 'pria', 'from-amber-700 to-orange-800', '#B45309', {
    bg: '#FEF3C7', ring: '#B45309', skin: '#E6B88A', hairStyle: 'short-part', hairColor: '#1C1917',
    expression: 'smile', outfit: 'batik', outfitColor: '#78350F', tieOrAccent: '#FBBF24',
  }),
  makeAvatar('avatar_15', 'Pak Guru Muda Ramah', 'pria', 'from-sky-500 to-blue-600', '#0EA5E9', {
    bg: '#E0F2FE', ring: '#0EA5E9', skin: '#FED7AA', hairStyle: 'spiky', hairColor: '#292524',
    expression: 'big-smile', outfit: 'shirt', outfitColor: '#0284C7',
  }),
  makeAvatar('avatar_16', 'Pak Guru Berjenggot Teduh', 'pria', 'from-teal-600 to-emerald-700', '#0F766E', {
    bg: '#CCFBF1', ring: '#0D9488', skin: '#E6B88A', headwear: 'peci', headwearColor: '#134E4A',
    facialHair: 'beard', hairColor: '#1E293B', expression: 'calm', outfit: 'shirt', outfitColor: '#0F766E',
  }),
  makeAvatar('avatar_17', 'Pak Guru Rompi Rajut', 'pria', 'from-stone-500 to-amber-700', '#78716C', {
    bg: '#F5F5F4', ring: '#78716C', skin: '#FDE68A', hairStyle: 'curly', hairColor: '#44403C',
    glasses: 'half', glassesColor: '#44403C', expression: 'smile', outfit: 'cardigan', outfitColor: '#57534E', tieOrAccent: '#D97706',
  }),
  makeAvatar('avatar_18', 'Pak Guru Kacamata Kotak', 'pria', 'from-blue-600 to-slate-700', '#1D4ED8', {
    bg: '#DBEAFE', ring: '#1D4ED8', skin: '#FED7AA', hairStyle: 'slick', hairColor: '#0F172A',
    glasses: 'square', glassesColor: '#0F172A', expression: 'calm', outfit: 'shirt', outfitColor: '#1D4ED8', accessory: 'pen-pocket',
  }),
  makeAvatar('avatar_19', 'Pak Guru Rambut Ikal Ceria', 'pria', 'from-emerald-500 to-green-700', '#059669', {
    bg: '#D1FAE5', ring: '#059669', skin: '#D69E72', hairStyle: 'curly', hairColor: '#18181B',
    expression: 'big-smile', outfit: 'batik', outfitColor: '#047857', tieOrAccent: '#6EE7B7',
  }),

  // =========================================================================
  // 20-30: Tambahan Guru Wanita Non-Hijab (Total 12 Wanita)
  // =========================================================================
  makeAvatar('avatar_20', 'Ibu Guru Rambut Bob Rapi', 'wanita', 'from-blue-500 to-sky-600', '#2563EB', {
    bg: '#DBEAFE', ring: '#2563EB', skin: '#FED7AA', hairStyle: 'bob', hairColor: '#1E293B',
    expression: 'warm', blush: true, outfit: 'blazer', outfitColor: '#1D4ED8', tieOrAccent: '#93C5FD',
  }),
  makeAvatar('avatar_21', 'Ibu Guru Blazer Navy', 'wanita', 'from-slate-600 to-blue-800', '#1E40AF', {
    bg: '#EFF6FF', ring: '#1E40AF', skin: '#FDE68A', hairStyle: 'bun', hairColor: '#27272A',
    glasses: 'cat-eye', glassesColor: '#1E3A8A', expression: 'smile', outfit: 'blazer', outfitColor: '#1E3A8A', tieOrAccent: '#60A5FA',
  }),
  makeAvatar('avatar_22', 'Ibu Guru Batik Klasik', 'wanita', 'from-amber-600 to-orange-700', '#D97706', {
    bg: '#FEF3C7', ring: '#D97706', skin: '#E6B88A', hairStyle: 'bun', hairColor: '#1C1917',
    expression: 'warm', blush: true, outfit: 'batik', outfitColor: '#92400E', tieOrAccent: '#FCD34D',
  }),
  makeAvatar('avatar_23', 'Ibu Guru Muda Ceria', 'wanita', 'from-rose-400 to-orange-500', '#F43F5E', {
    bg: '#FFE4E6', ring: '#F43F5E', skin: '#FED7AA', hairStyle: 'ponytail', hairColor: '#451A03',
    expression: 'big-smile', blush: true, outfit: 'cardigan', outfitColor: '#E11D48', tieOrAccent: '#FDA4AF',
  }),
  makeAvatar('avatar_24', 'Ibu Guru Senior Bijaksana', 'wanita', 'from-slate-400 to-slate-600', '#64748B', {
    bg: '#F1F5F9', ring: '#64748B', skin: '#FED7AA', hairStyle: 'bun', hairColor: '#94A3B8',
    glasses: 'half', glassesColor: '#334155', expression: 'calm', outfit: 'blazer', outfitColor: '#475569', tieOrAccent: '#CBD5E1',
  }),
  makeAvatar('avatar_25', 'Ibu Guru Kuncir Samping', 'wanita', 'from-teal-500 to-cyan-600', '#0D9488', {
    bg: '#CCFBF1', ring: '#0D9488', skin: '#FDE68A', hairStyle: 'ponytail', hairColor: '#1E293B',
    expression: 'smile', blush: true, outfit: 'shirt', outfitColor: '#0F766E',
  }),
  makeAvatar('avatar_26', 'Ibu Guru Cardigan Hangat', 'wanita', 'from-amber-500 to-yellow-600', '#D97706', {
    bg: '#FFFBEB', ring: '#F59E0B', skin: '#FED7AA', hairStyle: 'wavy', hairColor: '#78350F',
    expression: 'warm', blush: true, outfit: 'cardigan', outfitColor: '#B45309', tieOrAccent: '#FDE68A',
  }),
  makeAvatar('avatar_27', 'Ibu Guru Kacamata Bulat', 'wanita', 'from-sky-500 to-cyan-600', '#0284C7', {
    bg: '#E0F2FE', ring: '#0284C7', skin: '#FDE68A', hairStyle: 'bob', hairColor: '#44403C',
    glasses: 'round', glassesColor: '#0369A1', expression: 'smile', blush: true, outfit: 'cardigan', outfitColor: '#0284C7', tieOrAccent: '#BAE6FD',
  }),
  makeAvatar('avatar_28', 'Ibu Guru Rambut Ikal Anggun', 'wanita', 'from-emerald-500 to-teal-600', '#059669', {
    bg: '#ECFDF5', ring: '#059669', skin: '#D69E72', hairStyle: 'wavy', hairColor: '#18181B',
    expression: 'warm', blush: true, outfit: 'blazer', outfitColor: '#047857', tieOrAccent: '#A7F3D0',
  }),
  makeAvatar('avatar_29', 'Ibu Guru Pixie Modern', 'wanita', 'from-blue-500 to-cyan-600', '#0EA5E9', {
    bg: '#F0F9FF', ring: '#0EA5E9', skin: '#FED7AA', hairStyle: 'pixie', hairColor: '#334155',
    glasses: 'cat-eye', glassesColor: '#0284C7', expression: 'smile', outfit: 'blazer', outfitColor: '#0369A1', tieOrAccent: '#7DD3FC',
  }),
  makeAvatar('avatar_30', 'Ibu Guru Senyum Ramah', 'wanita', 'from-rose-500 to-red-600', '#E11D48', {
    bg: '#FFF1F2', ring: '#E11D48', skin: '#E6B88A', hairStyle: 'wavy', hairColor: '#292524',
    expression: 'big-smile', blush: true, outfit: 'batik', outfitColor: '#9F1239', tieOrAccent: '#FDA4AF',
  }),

  // =========================================================================
  // 31-40: Tambahan Guru Wanita Berhijab (Total 14 Hijab)
  // =========================================================================
  makeAvatar('avatar_31', 'Ibu Guru Hijab Navy Mutiara', 'hijab', 'from-blue-700 to-slate-800', '#1E3A8A', {
    bg: '#DBEAFE', ring: '#1E40AF', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#1E3A8A', headwearInner: '#2563EB',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#1E3A8A', accessory: 'brooch-pearl',
  }),
  makeAvatar('avatar_32', 'Ibu Guru Hijab Syar\'i Khaki', 'hijab', 'from-amber-600 to-stone-700', '#A16207', {
    bg: '#FEF9C3', ring: '#CA8A04', skin: '#FED7AA', headwear: 'hijab-syari', headwearColor: '#A16207', headwearInner: '#D97706',
    expression: 'calm', outfit: 'hijab-drape', outfitColor: '#A16207', accessory: 'brooch-pearl',
  }),
  makeAvatar('avatar_33', 'Ibu Guru Hijab Zaitun', 'hijab', 'from-lime-600 to-emerald-700', '#4D7C0F', {
    bg: '#ECFCCB', ring: '#65A30D', skin: '#E6B88A', headwear: 'hijab', headwearColor: '#3F6212', headwearInner: '#65A30D',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#3F6212', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_34', 'Ibu Guru Hijab Mocca Kacamata', 'hijab', 'from-stone-500 to-amber-800', '#78350F', {
    bg: '#FEF3C7', ring: '#92400E', skin: '#FED7AA', headwear: 'hijab-pashmina', headwearColor: '#78350F', headwearInner: '#B45309',
    glasses: 'round', glassesColor: '#451A03', expression: 'smile', outfit: 'hijab-drape', outfitColor: '#78350F',
  }),
  makeAvatar('avatar_35', 'Ibu Guru Pashmina Coral', 'hijab', 'from-orange-400 to-rose-500', '#FB7185', {
    bg: '#FFF1F2', ring: '#F43F5E', skin: '#FDE68A', headwear: 'hijab-pashmina', headwearColor: '#E11D48', headwearInner: '#FB7185',
    expression: 'big-smile', blush: true, outfit: 'hijab-drape', outfitColor: '#E11D48', accessory: 'brooch-flower',
  }),
  makeAvatar('avatar_36', 'Ibu Guru Hijab Abu Minimalis', 'hijab', 'from-slate-500 to-slate-700', '#475569', {
    bg: '#F1F5F9', ring: '#64748B', skin: '#FED7AA', headwear: 'hijab', headwearColor: '#475569', headwearInner: '#64748B',
    glasses: 'square', glassesColor: '#1E293B', expression: 'calm', outfit: 'hijab-drape', outfitColor: '#475569', accessory: 'brooch-pearl',
  }),
  makeAvatar('avatar_37', 'Ibu Guru Hijab Emerald', 'hijab', 'from-emerald-600 to-green-800', '#059669', {
    bg: '#D1FAE5', ring: '#059669', skin: '#E6B88A', headwear: 'hijab-syari', headwearColor: '#065F46', headwearInner: '#059669',
    expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#065F46', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_38', 'Ibu Guru Hijab Mustard', 'hijab', 'from-yellow-500 to-amber-600', '#CA8A04', {
    bg: '#FEF9C3', ring: '#EAB308', skin: '#FED7AA', headwear: 'hijab', headwearColor: '#B45309', headwearInner: '#EAB308',
    expression: 'smile', blush: true, outfit: 'hijab-drape', outfitColor: '#B45309', accessory: 'brooch-flower',
  }),
  makeAvatar('avatar_39', 'Ibu Guru Hijab Coklat Kopi', 'hijab', 'from-stone-600 to-stone-800', '#57534E', {
    bg: '#F5F5F4', ring: '#57534E', skin: '#D69E72', headwear: 'hijab-pashmina', headwearColor: '#44403C', headwearInner: '#78716C',
    expression: 'warm', outfit: 'hijab-drape', outfitColor: '#44403C', accessory: 'brooch-gold',
  }),
  makeAvatar('avatar_40', 'Ibu Guru Hijab Pastel Mint', 'hijab', 'from-teal-400 to-cyan-500', '#0D9488', {
    bg: '#F0FDFA', ring: '#14B8A6', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#0D9488', headwearInner: '#2DD4BF',
    glasses: 'cat-eye', glassesColor: '#115E59', expression: 'warm', blush: true, outfit: 'hijab-drape', outfitColor: '#0D9488',
  }),

  // =========================================================================
  // 41-50: Karakter Profesi & Bidang Studi Guru (Total 12 Profesi)
  // =========================================================================
  makeAvatar('avatar_41', 'Guru Sains / Laboratorium', 'profesi', 'from-cyan-500 to-teal-600', '#0891B2', {
    bg: '#ECFEFF', ring: '#0891B2', skin: '#FED7AA', hairStyle: 'short-part', hairColor: '#1E293B',
    glasses: 'square', glassesColor: '#0E7490', expression: 'smile', outfit: 'lab-coat', outfitColor: '#FFFFFF', tieOrAccent: '#0891B2', accessory: 'pen-pocket',
  }),
  makeAvatar('avatar_42', 'Guru Biologi / Kimia Hijab', 'profesi', 'from-teal-500 to-emerald-600', '#0D9488', {
    bg: '#F0FDFA', ring: '#0D9488', skin: '#FDE68A', headwear: 'hijab', headwearColor: '#0F766E', headwearInner: '#14B8A6',
    glasses: 'round', glassesColor: '#0F766E', expression: 'warm', outfit: 'lab-coat', outfitColor: '#FFFFFF', tieOrAccent: '#0D9488',
  }),
  makeAvatar('avatar_43', 'Guru Olahraga / PJOK Pria', 'profesi', 'from-sky-500 to-blue-600', '#0284C7', {
    bg: '#E0F2FE', ring: '#0284C7', skin: '#E6B88A', headwear: 'cap', headwearColor: '#1D4ED8', headwearInner: '#1E3A8A',
    expression: 'big-smile', outfit: 'sport', outfitColor: '#2563EB', tieOrAccent: '#FACC15', accessory: 'whistle',
  }),
  makeAvatar('avatar_44', 'Guru Olahraga / PJOK Wanita', 'profesi', 'from-emerald-500 to-teal-600', '#059669', {
    bg: '#D1FAE5', ring: '#059669', skin: '#FED7AA', headwear: 'cap', headwearColor: '#047857', headwearInner: '#065F46',
    hairStyle: 'ponytail', hairColor: '#292524', expression: 'big-smile', blush: true, outfit: 'sport', outfitColor: '#059669', tieOrAccent: '#FFFFFF', accessory: 'whistle',
  }),
  makeAvatar('avatar_45', 'Guru Matematika & Logika', 'profesi', 'from-blue-600 to-blue-800', '#1D4ED8', {
    bg: '#DBEAFE', ring: '#1D4ED8', skin: '#FDE68A', hairStyle: 'slick', hairColor: '#334155',
    glasses: 'half', glassesColor: '#1E3A8A', expression: 'calm', outfit: 'cardigan', outfitColor: '#1E3A8A', tieOrAccent: '#60A5FA', accessory: 'pen-pocket',
  }),
  makeAvatar('avatar_46', 'Guru Seni & Kreativitas', 'profesi', 'from-orange-500 to-rose-500', '#F97316', {
    bg: '#FFF7ED', ring: '#F97316', skin: '#FED7AA', hairStyle: 'wavy', hairColor: '#7C2D12',
    expression: 'big-smile', blush: true, outfit: 'cardigan', outfitColor: '#EA580C', tieOrAccent: '#FDE047', accessory: 'palette-pin',
  }),
  makeAvatar('avatar_47', 'Guru Musik & Paduan Suara', 'profesi', 'from-sky-500 to-cyan-600', '#0284C7', {
    bg: '#E0F2FE', ring: '#0284C7', skin: '#FDE68A', hairStyle: 'curly', hairColor: '#1E293B',
    expression: 'smile', outfit: 'blazer', outfitColor: '#0F172A', tieOrAccent: '#38BDF8', accessory: 'music-pin',
  }),
  makeAvatar('avatar_48', 'Guru BK / Konselor Siswa', 'profesi', 'from-rose-500 to-pink-600', '#E11D48', {
    bg: '#FFF1F2', ring: '#E11D48', skin: '#FED7AA', headwear: 'hijab', headwearColor: '#BE123C', headwearInner: '#F43F5E',
    expression: 'warm', blush: true, outfit: 'blazer', outfitColor: '#9F1239', tieOrAccent: '#FDA4AF', accessory: 'heart-pin',
  }),
  makeAvatar('avatar_49', 'Pembina Pramuka Sekolah', 'profesi', 'from-amber-700 to-yellow-800', '#92400E', {
    bg: '#FEF3C7', ring: '#92400E', skin: '#E6B88A', headwear: 'scout-hat', headwearColor: '#78350F', headwearInner: '#92400E',
    expression: 'smile', outfit: 'scout', outfitColor: '#B45309', tieOrAccent: '#DC2626',
  }),
  makeAvatar('avatar_50', 'Pustakawan & Literasi', 'profesi', 'from-teal-600 to-blue-700', '#0F766E', {
    bg: '#F0FDFA', ring: '#0F766E', skin: '#FDE68A', hairStyle: 'bun', hairColor: '#334155',
    glasses: 'round', glassesColor: '#0F766E', expression: 'warm', blush: true, outfit: 'cardigan', outfitColor: '#0F766E', tieOrAccent: '#FDE047', accessory: 'book-pin',
  }),
];

export function renderUserAvatar(avatarId?: string | null, className: string = 'w-10 h-10'): React.ReactNode {
  if (
    avatarId &&
    (avatarId.startsWith('data:image') ||
      avatarId.startsWith('http://') ||
      avatarId.startsWith('https://') ||
      avatarId.startsWith('/'))
  ) {
    const resolvedSrc = getGoogleDriveThumbnailUrl(avatarId, 320) || avatarId;
    return <img src={resolvedSrc} alt="Avatar" className={`${className} rounded-full object-cover`} />;
  }
  const match = AVATAR_LIST.find((a) => a.id === avatarId) || AVATAR_LIST[0];
  return match.svg(className);
}
