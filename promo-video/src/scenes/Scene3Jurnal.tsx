import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { SceneTransition, SectionHeader } from '../components/Chrome';

const STATS = [
  { label: 'Hadir', value: '30', color: '#10B981', bg: '#ECFDF5' },
  { label: 'Sakit', value: '1', color: '#F59E0B', bg: '#FFFBEB' },
  { label: 'Izin', value: '1', color: '#0284C7', bg: '#F0F9FF' },
  { label: 'Alpa', value: '0', color: '#E11D48', bg: '#FFF1F2' },
];

export const Scene3Jurnal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const cardY = interpolate(cardSpring, [0, 1], [100, 0]);

  const saved = frame >= 112;
  const saveSpring = spring({
    frame: Math.max(0, frame - 112),
    fps,
    config: { damping: 12, stiffness: 135 },
  });

  return (
    <SceneTransition durationInFrames={210}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '195px 60px 80px',
          gap: 44,
        }}
      >
        <SectionHeader
          kicker="02 • JURNAL & ABSENSI KBM"
          title="Isi Jurnal Kelas dalam Hitungan Detik"
          subtitle="Absensi siswa, materi ajar, perangkat pembelajaran & sistem blok terintegrasi"
        />

        {/* Bento Jurnal Card */}
        <div
          style={{
            width: 860,
            background: '#FFFFFF',
            borderRadius: 42,
            padding: 40,
            transform: `translateY(${cardY}px)`,
            opacity: cardSpring,
            boxShadow: '0 40px 90px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: 28,
            color: COLORS.textDark,
          }}
        >
          {/* Class Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '2px solid #E2E8F0',
              paddingBottom: 24,
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 21,
                  fontWeight: 700,
                  color: COLORS.teal,
                }}
              >
                JAM KE 1–2 • 07:30 – 08:50 WITA
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, marginTop: 4 }}>
                Kelas VIII-A — Matematika
              </div>
            </div>
            <div
              style={{
                background: '#CCFBF1',
                color: '#0F766E',
                padding: '10px 20px',
                borderRadius: 16,
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              Sistem Blok ✓
            </div>
          </div>

          {/* 4 Attendance Chips */}
          <div style={{ display: 'flex', gap: 16 }}>
            {STATS.map((st, i) => {
              const s = spring({
                frame: Math.max(0, frame - (24 + i * 10)),
                fps,
                config: { damping: 14, stiffness: 140 },
              });
              return (
                <div
                  key={st.label}
                  style={{
                    flex: 1,
                    background: st.bg,
                    borderRadius: 24,
                    padding: '22px 16px',
                    textAlign: 'center',
                    transform: `scale(${s})`,
                    border: `2px solid ${st.color}33`,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 44,
                      fontWeight: 800,
                      color: st.color,
                    }}
                  >
                    {st.value}
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.textSubtle,
                    }}
                  >
                    {st.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Materi & Kegiatan Box */}
          <div
            style={{
              background: '#F1F5F9',
              borderRadius: 24,
              padding: '24px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: COLORS.textSubtle,
                textTransform: 'uppercase',
                letterSpacing: 1.2,
              }}
            >
              Ringkasan Materi & Kegiatan
            </div>
            <div style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.35 }}>
              Persamaan Linear Dua Variabel — Diskusi kelompok & latihan soal interaktif.
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <span
                style={{
                  background: '#E0F2FE',
                  color: '#0369A1',
                  padding: '8px 16px',
                  borderRadius: 12,
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                ✓ Modul Ajar Terlampir
              </span>
              <span
                style={{
                  background: '#DCFCE7',
                  color: '#15803D',
                  padding: '8px 16px',
                  borderRadius: 12,
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                ✓ Foto Kelas Terverifikasi
              </span>
            </div>
          </div>

          {/* Save Status Banner */}
          <div
            style={{
              borderRadius: 22,
              padding: '24px 30px',
              background: saved ? COLORS.teal : '#E2E8F0',
              color: saved ? '#FFFFFF' : COLORS.textSubtle,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              transform: saved
                ? `scale(${interpolate(saveSpring, [0, 0.5, 1], [0.95, 1.03, 1])})`
                : 'scale(1)',
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 800 }}>
              {saved
                ? '✓ Jurnal & Rekap KBM Tersimpan Otomatis'
                : 'Siap Simpan ke Rekap Sekolah...'}
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              {saved ? 'SYNCED' : 'DRAFT'}
            </div>
          </div>
        </div>
      </div>
    </SceneTransition>
  );
};
