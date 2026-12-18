import React from 'react';
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_MONO } from '../theme';
import { TouchCursor } from './InteractivePhone';

const cardStyle: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: 20,
  padding: 18,
  boxShadow: '0 6px 20px rgba(15, 23, 42, 0.06)',
  border: '1px solid #E2E8F0',
};

const ToastBanner: React.FC<{
  showAt: number;
  text: string;
  color?: string;
}> = ({ showAt, text, color = '#0F766E' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < showAt) return null;
  const s = spring({
    frame: frame - showAt,
    fps,
    config: { damping: 14, stiffness: 150 },
  });
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 28,
        left: 20,
        right: 20,
        transform: `translateY(${interpolate(s, [0, 1], [60, 0])}px)`,
        opacity: s,
        background: color,
        color: '#FFFFFF',
        borderRadius: 16,
        padding: '14px 18px',
        fontSize: 16,
        fontWeight: 800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 14px 32px rgba(0,0,0,0.28)',
        zIndex: 40,
      }}
    >
      <span>{text}</span>
      <span style={{ fontSize: 18 }}>✓</span>
    </div>
  );
};

/* ========================================================================== */
/* DEMO 1: Presensi Guru GPS+Selfie (0..135) -> QR Gerbang + WA Ortu (135..270)*/
/* ========================================================================== */
export const DemoPresensiGpsQr: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isPhaseB = frame >= 135;

  if (!isPhaseB) {
    // Phase A: Guru GPS Lock -> Tap Selfie -> Camera Flash -> Hadir Recorded
    const gpsLocked = frame >= 28;
    const tapped = frame >= 62;
    const flashOpacity = interpolate(frame, [64, 68, 76], [0, 0.9, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const radarPulse = (frame % 36) / 36;

    return (
      <div
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          height: '100%',
          position: 'relative',
        }}
      >
        {/* GPS Map Card */}
        <div
          style={{
            ...cardStyle,
            background: 'linear-gradient(160deg, #ECFEFF, #F0FDFA)',
            border: `1.5px solid ${gpsLocked ? '#14B8A6' : '#CBD5E1'}`,
            position: 'relative',
            height: 230,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* Simulated map grid */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(15,118,110,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(15,118,110,0.08) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          {/* Radar ring */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 140,
              height: 140,
              borderRadius: '50%',
              border: '2px solid rgba(20,184,166,0.45)',
              background: 'rgba(20,184,166,0.08)',
              transform: `translate(-50%, -50%) scale(${0.6 + radarPulse * 0.7})`,
              opacity: 1 - radarPulse,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: COLORS.teal,
              border: '4px solid #FFFFFF',
              boxShadow: '0 4px 12px rgba(15,118,110,0.45)',
              transform: 'translate(-50%, -50%)',
            }}
          />
          <div
            style={{
              position: 'relative',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: '#0F172A',
                background: '#FFFFFF',
                padding: '5px 12px',
                borderRadius: 999,
              }}
            >
              GPS Geofencing
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: gpsLocked ? '#065F46' : '#92400E',
                background: gpsLocked ? '#D1FAE5' : '#FEF3C7',
                padding: '5px 12px',
                borderRadius: 999,
              }}
            >
              {gpsLocked ? 'Radius 12m • Area Sekolah ✓' : 'Mencari Koordinat...'}
            </span>
          </div>
          <div
            style={{
              position: 'relative',
              fontFamily: FONT_MONO,
              fontSize: 12,
              fontWeight: 700,
              color: '#0F766E',
              background: 'rgba(255,255,255,0.9)',
              padding: '6px 12px',
              borderRadius: 10,
              alignSelf: 'flex-start',
            }}
          >
            0.7324° N, 124.5912° E • Akurasi 4m
          </div>
        </div>

        {/* Selfie Camera Preview Card */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0F172A' }}>
              Verifikasi Kamera Selfie
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: tapped ? '#059669' : '#64748B',
              }}
            >
              {tapped ? 'Foto Tervalidasi ✓' : 'Kamera Aktif'}
            </span>
          </div>

          <div
            style={{
              height: 220,
              borderRadius: 16,
              background: tapped
                ? 'linear-gradient(135deg, #0F766E, #065F46)'
                : 'linear-gradient(135deg, #1E293B, #0F172A)',
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            {/* Face framing guide */}
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: '50%',
                border: `3px dashed ${tapped ? '#34D399' : '#2DD4BF'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ fontSize: 42 }}>{tapped ? '✓' : '👤'}</div>
            </div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: '#E2E8F0',
                fontFamily: FONT_MONO,
              }}
            >
              {tapped
                ? 'HADIR • 07:14 WITA • WATERMARK GPS'
                : 'Posisikan wajah di dalam bingkai'}
            </div>
            {/* Shutter Flash */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: '#FFFFFF',
                opacity: flashOpacity,
              }}
            />
          </div>

          {/* Primary Action Button */}
          <div
            style={{
              background: tapped
                ? '#10B981'
                : `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
              color: '#FFFFFF',
              borderRadius: 14,
              padding: '16px 20px',
              textAlign: 'center',
              fontSize: 17,
              fontWeight: 800,
              boxShadow: '0 8px 20px rgba(15, 118, 110, 0.28)',
            }}
          >
            {tapped ? 'Presensi Datang Tercatat ✓' : 'Ambil Selfie & Absen Datang'}
          </div>

          {/* Quick Status Pills */}
          <div style={{ display: 'flex', gap: 10 }}>
            {['Sakit', 'Izin', 'Dinas Luar'].map((m) => (
              <div
                key={m}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  padding: '10px 6px',
                  borderRadius: 12,
                  background: '#F1F5F9',
                  color: '#475569',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {m}
              </div>
            ))}
          </div>
        </div>

        <TouchCursor x={275} y={625} tapFrame={62} appearFrame={36} hideFrame={92} />
        <ToastBanner showAt={72} text="Presensi Datang 07:14 WITA Tersimpan" />
      </div>
    );
  }

  // Phase B (135..270): QR Gerbang Siswa Scanner -> Instant WhatsApp Parent Notification
  const f = frame - 135;
  const scanned = f >= 46;
  const laserY = interpolate(f % 40, [0, 20, 40], [18, 225, 18]);
  const waSpring = spring({
    frame: Math.max(0, f - 58),
    fps,
    config: { damping: 14, stiffness: 135 },
  });

  return (
    <div
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        height: '100%',
        position: 'relative',
      }}
    >
      {/* Floating WhatsApp Push Notification from Top */}
      {f >= 58 && (
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            right: 14,
            zIndex: 45,
            transform: `translateY(${interpolate(waSpring, [0, 1], [-120, 0])}px)`,
            opacity: waSpring,
            background: '#0F172A',
            color: '#FFFFFF',
            borderRadius: 20,
            padding: '14px 16px',
            border: '1.5px solid #22C55E',
            boxShadow: '0 20px 44px rgba(0,0,0,0.45)',
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: '#22C55E',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              fontWeight: 900,
              flexShrink: 0,
            }}
          >
            WA
          </div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                fontWeight: 800,
                color: '#4ADE80',
              }}
            >
              <span>WhatsApp • SIPJAM Sekolah</span>
              <span style={{ color: '#94A3B8', fontWeight: 600 }}>Baru saja</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4, lineHeight: 1.35 }}>
              Ananda <b>Ahmad Fauzan (IX-A)</b> telah tiba di sekolah pukul{' '}
              <b>07:08 WITA</b> ✓
            </div>
          </div>
        </div>
      )}

      {/* QR Kiosk Viewfinder */}
      <div
        style={{
          ...cardStyle,
          background: '#0F172A',
          border: `2px solid ${scanned ? '#10B981' : '#334155'}`,
          height: 310,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: 196,
            height: 196,
            borderRadius: 22,
            border: `4px solid ${scanned ? '#10B981' : '#2DD4BF'}`,
            background: '#FFFFFF',
            padding: 16,
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 6,
            position: 'relative',
          }}
        >
          {[1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1].map(
            (v, idx) => (
              <div
                key={idx}
                style={{
                  background: v ? '#0F172A' : '#E2E8F0',
                  borderRadius: 3,
                }}
              />
            )
          )}
          {!scanned && (
            <div
              style={{
                position: 'absolute',
                left: -10,
                right: -10,
                top: laserY - 40,
                height: 4,
                background: '#2DD4BF',
                boxShadow: '0 0 18px #2DD4BF',
              }}
            />
          )}
        </div>
        <div
          style={{
            fontSize: 15,
            fontWeight: 800,
            color: scanned ? '#34D399' : '#CBD5E1',
            fontFamily: FONT_MONO,
          }}
        >
          {scanned ? 'SCAN BERHASIL • TERVERIFIKASI ✓' : 'MEMINDAI KARTU QR SISWA...'}
        </div>
      </div>

      {/* Live Synced Feed */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
          Sinkronisasi Otomatis Real-Time
        </div>
        {[
          {
            name: 'Ahmad Fauzan • IX-A',
            status: scanned ? 'Hadir 07:08 • Notif WA Terkirim' : 'Menunggu Scan...',
            ok: scanned,
          },
          {
            name: 'Siti Rahmawati • IX-A',
            status: 'Hadir 07:05 • Sinkron Jurnal Mapel',
            ok: true,
          },
          {
            name: 'Budi Santoso • VIII-B',
            status: 'Hadir 07:03 • Sinkron Wali Kelas',
            ok: true,
          },
        ].map((row) => (
          <div
            key={row.name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: 14,
              background: row.ok ? '#F0FDF4' : '#F8FAFC',
              border: `1px solid ${row.ok ? '#BBF7D0' : '#E2E8F0'}`,
            }}
          >
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
                {row.name}
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: row.ok ? '#059669' : '#64748B',
                  marginTop: 2,
                }}
              >
                {row.status}
              </div>
            </div>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: row.ok ? '#10B981' : '#CBD5E1',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              ✓
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* DEMO 2: Jurnal KBM & Sistem Blok (0..135) -> Verifikasi & BK (135..270)    */
/* ========================================================================== */
export const DemoJurnalVerifBk: React.FC = () => {
  const frame = useCurrentFrame();
  const isPhaseB = frame >= 135;

  if (!isPhaseB) {
    const fullText = 'Persamaan Kuadrat & Latihan Grafik Fungsi';
    const charCount = Math.floor(
      interpolate(frame, [18, 66], [0, fullText.length], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
    const saved = frame >= 84;

    return (
      <div
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          height: '100%',
          position: 'relative',
        }}
      >
        <div
          style={{
            ...cardStyle,
            background: 'linear-gradient(135deg, #0F766E, #115E59)',
            color: '#FFFFFF',
            border: 'none',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#99F6E4' }}>
            JADWAL SISTEM BLOK • JAM KE 1–2
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
            Matematika — Kelas IX-A
          </div>
          <div
            style={{
              marginTop: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(255,255,255,0.16)',
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            <span>✓ 31/32 Siswa Hadir (Auto-Sinkron Gerbang)</span>
          </div>
        </div>

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#475569', marginBottom: 6 }}>
              Materi & Kegiatan Pembelajaran
            </div>
            <div
              style={{
                minHeight: 84,
                borderRadius: 14,
                border: '2px solid #14B8A6',
                background: '#F8FAFC',
                padding: 14,
                fontSize: 16,
                fontWeight: 700,
                color: '#0F172A',
                lineHeight: 1.4,
              }}
            >
              {fullText.slice(0, charCount)}
              {charCount < fullText.length && (
                <span style={{ color: '#14B8A6' }}>|</span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div
              style={{
                flex: 1,
                background: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: 14,
                padding: 12,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>
                Perangkat Ajar
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
                Modul_Bab3.pdf ✓
              </div>
            </div>
            <div
              style={{
                flex: 1,
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: 14,
                padding: 12,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#2563EB' }}>
                Absensi Kelas
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
                1 Sakit (Otomatis)
              </div>
            </div>
          </div>

          <div
            style={{
              background: saved
                ? '#10B981'
                : `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
              color: '#FFFFFF',
              borderRadius: 14,
              padding: '16px 20px',
              textAlign: 'center',
              fontSize: 17,
              fontWeight: 800,
              marginTop: 4,
            }}
          >
            {saved ? 'Jurnal KBM Tersimpan ✓' : 'Simpan Jurnal Pembelajaran'}
          </div>
        </div>

        <TouchCursor x={275} y={530} tapFrame={84} appearFrame={62} hideFrame={112} />
        <ToastBanner showAt={90} text="Jurnal KBM & Perangkat Terkirim ke Kepsek" />
      </div>
    );
  }

  // Phase B (135..270): Pusat Verifikasi 1 Klik + Catatan BK
  const f = frame - 135;
  const approved = f >= 60;
  const items = [
    { type: 'GPS Presensi', who: 'Winda Lestari, S.Pd', detail: '07:12 • Radius 8m' },
    { type: 'Jurnal KBM', who: 'Rahmat Hidayat, M.Pd', detail: 'Matematika IX-A • Blok 1-2' },
    { type: 'Jurnal BK', who: 'Nurul Aini (BK)', detail: 'Tindak Lanjut Konseling VIII-C' },
    { type: 'Guru Piket', who: 'Agus Salim, S.Pd', detail: 'Laporan Gerbang & KBM' },
  ];

  return (
    <div
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        height: '100%',
        position: 'relative',
      }}
    >
      <div
        style={{
          ...cardStyle,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#0F172A',
          color: '#FFFFFF',
          border: 'none',
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#2DD4BF' }}>
            PUSAT VERIFIKASI KEPSEK
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>
            {approved ? '0 Menunggu • Semua Sah' : '4 Dokumen Menunggu'}
          </div>
        </div>
        <div
          style={{
            background: approved ? '#10B981' : '#14B8A6',
            color: '#FFFFFF',
            padding: '10px 16px',
            borderRadius: 12,
            fontSize: 14,
            fontWeight: 800,
          }}
        >
          {approved ? 'Disetujui ✓' : 'Setujui Semua'}
        </div>
      </div>

      {items.map((it) => (
        <div
          key={it.who}
          style={{
            ...cardStyle,
            padding: '14px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderColor: approved ? '#86EFAC' : '#E2E8F0',
            background: approved ? '#F0FDF4' : '#FFFFFF',
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: COLORS.teal }}>
              {it.type}
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
              {it.who}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B' }}>
              {it.detail}
            </div>
          </div>
          <div
            style={{
              padding: '7px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 800,
              background: approved ? '#DCFCE7' : '#FEF3C7',
              color: approved ? '#15803D' : '#B45309',
            }}
          >
            {approved ? 'Disetujui ✓' : 'Menunggu'}
          </div>
        </div>
      ))}

      <TouchCursor x={450} y={76} tapFrame={60} appearFrame={30} hideFrame={88} />
      <ToastBanner showAt={68} text="4 Verifikasi & Catatan BK Disetujui 1 Klik" />
    </div>
  );
};

/* ========================================================================== */
/* DEMO 3: Ujian CBT Anti-Cheat & Gradebook (0..135) -> E-Rapor ZIP (135..270)*/
/* ========================================================================== */
export const DemoUjianRapor: React.FC = () => {
  const frame = useCurrentFrame();
  const isPhaseB = frame >= 135;

  if (!isPhaseB) {
    const alertActive = frame >= 36 && frame < 76;
    const showGradebook = frame >= 76;

    if (!showGradebook) {
      return (
        <div
          style={{
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            height: '100%',
            position: 'relative',
          }}
        >
          <div
            style={{
              ...cardStyle,
              background: '#0F172A',
              color: '#FFFFFF',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#38BDF8' }}>
                UJIAN CBT ANTI-CHEAT
              </div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>
                Sumatif Akhir • Matematika IX
              </div>
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 18,
                fontWeight: 800,
                color: '#FDE68A',
                background: 'rgba(245,158,11,0.18)',
                padding: '6px 12px',
                borderRadius: 10,
              }}
            >
              44:12
            </div>
          </div>

          <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#64748B' }}>
              SOAL 14 DARI 30
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#0F172A', lineHeight: 1.4 }}>
              Akar-akar persamaan kuadrat x² − 5x + 6 = 0 adalah...
            </div>
            {['A. x = 2 atau x = 3', 'B. x = -2 atau x = 3', 'C. x = 1 atau x = 6'].map(
              (opt, i) => (
                <div
                  key={opt}
                  style={{
                    padding: '13px 16px',
                    borderRadius: 12,
                    border: i === 0 ? '2px solid #14B8A6' : '1px solid #CBD5E1',
                    background: i === 0 ? '#F0FDFA' : '#FFFFFF',
                    fontSize: 15,
                    fontWeight: 700,
                    color: '#0F172A',
                  }}
                >
                  {opt}
                </div>
              )
            )}
          </div>

          {/* Anti-Cheat Pop-up Warning */}
          {alertActive && (
            <div
              style={{
                position: 'absolute',
                inset: 20,
                background: 'rgba(15, 23, 42, 0.92)',
                borderRadius: 24,
                border: '2px solid #F43F5E',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 28,
                textAlign: 'center',
                gap: 14,
                zIndex: 40,
              }}
            >
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  background: 'rgba(244,63,94,0.2)',
                  color: '#FB7185',
                  fontSize: 34,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ⚠
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>
                Pindah Tab Terdeteksi!
              </div>
              <div style={{ fontSize: 15, color: '#CBD5E1', lineHeight: 1.4 }}>
                Sistem Anti-Cheat mencatat pelanggaran (1/3) dan mengirim peringatan ke
                Pengawas secara otomatis.
              </div>
              <div
                style={{
                  background: '#F43F5E',
                  color: '#FFFFFF',
                  padding: '10px 24px',
                  borderRadius: 999,
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                LAYAR TERKUNCI • MODE UJIAN AMAN
              </div>
            </div>
          )}
        </div>
      );
    }

    // Gradebook Auto-Calc (frame 76..135)
    const calcProgress = interpolate(frame, [80, 114], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const finalScore = Math.round(interpolate(calcProgress, [0, 1], [0, 91]));

    return (
      <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            ...cardStyle,
            background: 'linear-gradient(135deg, #0F766E, #0E7490)',
            color: '#FFFFFF',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#A5F3FC' }}>
            GRADEBOOK KURIKULUM MERDEKA
          </div>
          <div style={{ fontSize: 21, fontWeight: 800, marginTop: 4 }}>
            Kalkulasi Bobot Otomatis
          </div>
          <div style={{ fontSize: 13, color: '#E0F2FE', marginTop: 4 }}>
            Harian 40% • Formatif 30% • Sumatif 30%
          </div>
        </div>

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { name: 'Ahmad Fauzan', h: 89, f: 92, s: 93, total: finalScore },
            { name: 'Siti Rahmawati', h: 92, f: 90, s: 94, total: Math.min(92, finalScore + 1) },
            { name: 'Rizky Pratama', h: 84, f: 86, s: 88, total: Math.min(86, finalScore) },
          ].map((st) => (
            <div
              key={st.name}
              style={{
                padding: 14,
                borderRadius: 14,
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                  {st.name}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#64748B', marginTop: 3 }}>
                  H: {st.h} • F: {st.f} • S: {st.s}
                </div>
              </div>
              <div
                style={{
                  background: '#CCFBF1',
                  color: '#0F766E',
                  fontFamily: FONT_MONO,
                  fontSize: 22,
                  fontWeight: 900,
                  padding: '8px 16px',
                  borderRadius: 12,
                }}
              >
                {st.total}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Phase B (135..270): E-Rapor QR Verification + Bulk ZIP Download
  const f = frame - 135;
  const downloading = f >= 46;
  const pct = Math.round(
    interpolate(f, [46, 102], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  return (
    <div
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        height: '100%',
        position: 'relative',
      }}
    >
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: COLORS.teal }}>
              E-RAPOR KURIKULUM MERDEKA
            </div>
            <div style={{ fontSize: 19, fontWeight: 800, color: '#0F172A' }}>
              Ahmad Fauzan • IX-A
            </div>
          </div>
          <div
            style={{
              background: '#DCFCE7',
              color: '#15803D',
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            QR SAH ✓
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 14,
            alignItems: 'center',
            background: '#F8FAFC',
            padding: 14,
            borderRadius: 14,
            border: '1px solid #E2E8F0',
          }}
        >
          {/* Mini Verification QR */}
          <div
            style={{
              width: 78,
              height: 78,
              background: '#FFFFFF',
              border: '2px solid #0F766E',
              borderRadius: 10,
              padding: 7,
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 3,
              flexShrink: 0,
            }}
          >
            {[1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1].map((v, i) => (
              <div
                key={i}
                style={{ background: v ? '#0F172A' : '#E2E8F0', borderRadius: 2 }}
              />
            ))}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
              Tanda Tangan & Verifikasi QR
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginTop: 3 }}>
              Pindai QR untuk cek keaslian dokumen rapor langsung di portal SIPJAM.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {[
            { mapel: 'Matematika', nilai: 91 },
            { mapel: 'IPA Terpadu', nilai: 89 },
            { mapel: 'B. Indonesia', nilai: 93 },
          ].map((m) => (
            <div
              key={m.mapel}
              style={{
                flex: 1,
                background: '#F0FDFA',
                border: '1px solid #99F6E4',
                borderRadius: 12,
                padding: '10px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0F766E' }}>
                {m.mapel}
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#0F172A' }}>
                {m.nilai}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bulk Download Card */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
          Cetak & Unduh Massal (1 Kelas)
        </div>
        <div
          style={{
            background:
              pct === 100
                ? '#10B981'
                : `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
            color: '#FFFFFF',
            borderRadius: 14,
            padding: '16px 20px',
            textAlign: 'center',
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          {pct === 100
            ? 'Rapor_IX-A_32Siswa.zip Siap ✓'
            : downloading
              ? `Mengemas 32 Rapor... ${pct}%`
              : 'Unduh Semua Rapor (ZIP) 1 Klik'}
        </div>
        {downloading && (
          <div
            style={{
              height: 12,
              borderRadius: 999,
              background: '#E2E8F0',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #14B8A6, #10B981)',
                borderRadius: 999,
              }}
            />
          </div>
        )}
      </div>

      <TouchCursor x={275} y={456} tapFrame={46} appearFrame={20} hideFrame={76} />
      <ToastBanner showAt={104} text="32 Rapor Kelas IX-A Berhasil Diunduh (ZIP)" />
    </div>
  );
};

/* ========================================================================== */
/* DEMO 4: Dashboard EWS (0..135) -> Leaderboard & Ekspor (135..270)          */
/* ========================================================================== */
export const DemoDashboardAnalitik: React.FC = () => {
  const frame = useCurrentFrame();
  const isPhaseB = frame >= 135;

  if (!isPhaseB) {
    const pct = interpolate(frame, [8, 44], [72, 98.4], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }).toFixed(1);
    const handled = frame >= 76;

    return (
      <div
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          height: '100%',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ ...cardStyle, flex: 1, background: '#0F172A', color: '#FFFFFF' }}>
            <div style={{ fontSize: 12, color: '#94A3B8', fontWeight: 700 }}>
              KEHADIRAN HARI INI
            </div>
            <div style={{ fontSize: 34, fontWeight: 900, color: '#2DD4BF', marginTop: 4 }}>
              {pct}%
            </div>
          </div>
          <div style={{ ...cardStyle, flex: 1 }}>
            <div style={{ fontSize: 12, color: '#64748B', fontWeight: 700 }}>
              GURU & TU AKTIF
            </div>
            <div style={{ fontSize: 34, fontWeight: 900, color: '#0F172A', marginTop: 4 }}>
              42/42
            </div>
          </div>
        </div>

        {/* EWS Alert Card */}
        <div
          style={{
            ...cardStyle,
            border: `2px solid ${handled ? '#10B981' : '#F59E0B'}`,
            background: handled ? '#F0FDF4' : '#FFFBEB',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: handled ? '#059669' : '#B45309',
              }}
            >
              {handled ? '✓ EWS DITINDAKLANJUTI' : '⚠ EARLY WARNING SYSTEM (EWS)'}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#64748B' }}>
              Prioritas Tinggi
            </span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
            2 Siswa terdeteksi Alpa 3x berturut-turut (VIII-C)
          </div>
          <div
            style={{
              background: handled ? '#10B981' : '#F59E0B',
              color: '#FFFFFF',
              borderRadius: 12,
              padding: '12px 16px',
              textAlign: 'center',
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            {handled
              ? 'Notifikasi BK & Wali Kelas Terkirim ✓'
              : 'Kirim Intervensi ke Guru BK & Ortu'}
          </div>
        </div>

        {/* Action Center List */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
            Action Center Real-Time
          </div>
          {[
            'Matriks Harian Guru: 100% Terisi',
            'Jurnal KBM Disetujui: 38/38 Kelas',
            'Deteksi Hari Libur SKB: Aktif',
          ].map((line) => (
            <div
              key={line}
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: '#334155',
                padding: '10px 12px',
                borderRadius: 10,
                background: '#F8FAFC',
              }}
            >
              ✓ {line}
            </div>
          ))}
        </div>

        <TouchCursor x={275} y={325} tapFrame={76} appearFrame={48} hideFrame={106} />
        <ToastBanner showAt={84} text="EWS Terhubung ke Guru BK & Orang Tua" />
      </div>
    );
  }

  // Phase B (135..270): Leaderboard + Animated Chart + 1-Click Export
  const f = frame - 135;
  const barScale = interpolate(f, [6, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exported = f >= 74;

  return (
    <div
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        height: '100%',
        position: 'relative',
      }}
    >
      {/* Animated Attendance Bar Chart */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
          Tren Kedisiplinan Mingguan
        </div>
        <div
          style={{
            height: 150,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            paddingTop: 10,
          }}
        >
          {[
            { d: 'Sen', h: 92 },
            { d: 'Sel', h: 96 },
            { d: 'Rab', h: 94 },
            { d: 'Kam', h: 98 },
            { d: 'Jum', h: 99 },
          ].map((b) => (
            <div
              key={b.d}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: COLORS.teal }}>
                {Math.round(b.h * barScale)}%
              </div>
              <div
                style={{
                  width: 48,
                  height: Math.round(b.h * 1.05 * barScale),
                  borderRadius: '10px 10px 4px 4px',
                  background: `linear-gradient(180deg, ${COLORS.tealBright}, ${COLORS.teal})`,
                }}
              />
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748B' }}>{b.d}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
          Leaderboard Kinerja Guru
        </div>
        {[
          { rank: '#1', name: 'Winda Lestari, S.Pd', score: '100%' },
          { rank: '#2', name: 'Rahmat Hidayat, M.Pd', score: '99%' },
          { rank: '#3', name: 'Sarah Alheid, S.Pd', score: '98%' },
        ].map((g) => (
          <div
            key={g.name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 12px',
              borderRadius: 12,
              background: '#F8FAFC',
            }}
          >
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  fontWeight: 900,
                  color: '#D97706',
                  background: '#FEF3C7',
                  padding: '4px 8px',
                  borderRadius: 8,
                }}
              >
                {g.rank}
              </span>
              <span style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
                {g.name}
              </span>
            </div>
            <span style={{ fontSize: 15, fontWeight: 900, color: '#059669' }}>
              {g.score}
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          background: exported
            ? '#10B981'
            : `linear-gradient(135deg, ${COLORS.tealBright}, ${COLORS.teal})`,
          color: '#FFFFFF',
          borderRadius: 14,
          padding: '16px 20px',
          textAlign: 'center',
          fontSize: 16,
          fontWeight: 800,
        }}
      >
        {exported ? 'Rekap_Bulanan_Resmi.pdf Diunduh ✓' : 'Ekspor Rekap Bulanan (PDF / CSV)'}
      </div>

      <TouchCursor x={275} y={592} tapFrame={74} appearFrame={48} hideFrame={104} />
      <ToastBanner showAt={82} text="Laporan Siap Cetak Kop Sekolah Tersimpan" />
    </div>
  );
};

/* ========================================================================== */
/* DEMO 5: Cmd+K + Asisten AI (0..120) -> Tema WITA/SKB & Lite PWA (120..240) */
/* ========================================================================== */
export const DemoSmartTech: React.FC = () => {
  const frame = useCurrentFrame();
  const isPhaseB = frame >= 120;

  if (!isPhaseB) {
    const q = 'Siapa siswa tidak hadir hari ini?';
    const a = '2 siswa: Budi (Sakit, surat terverifikasi) & Rina (Izin). Keduanya sudah sinkron ke Jurnal Mapel.';
    const qLen = Math.floor(
      interpolate(frame, [10, 36], [0, q.length], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );
    const aLen = Math.floor(
      interpolate(frame, [44, 102], [0, a.length], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    );

    return (
      <div
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          height: '100%',
        }}
      >
        {/* Cmd+K Spotlight Bar */}
        <div
          style={{
            ...cardStyle,
            background: '#0F172A',
            color: '#FFFFFF',
            border: '1.5px solid #38BDF8',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '14px 16px',
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 700, color: '#E2E8F0' }}>
            🔍 Cari menu, kelas, atau rekap...
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              fontWeight: 800,
              color: '#38BDF8',
              background: 'rgba(56,189,248,0.16)',
              padding: '4px 10px',
              borderRadius: 8,
            }}
          >
            ⌘K
          </span>
        </div>

        {/* Live AI Assistant Chat */}
        <div
          style={{
            ...cardStyle,
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #14B8A6, #38BDF8)',
                color: '#FFFFFF',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 15,
              }}
            >
              AI
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                Asisten AI SIPJAM
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>
                Online • Tanya Data & Panduan Instan
              </div>
            </div>
          </div>

          {/* User bubble */}
          <div
            style={{
              alignSelf: 'flex-end',
              background: '#0F766E',
              color: '#FFFFFF',
              padding: '12px 16px',
              borderRadius: '18px 18px 4px 18px',
              fontSize: 15,
              fontWeight: 700,
              maxWidth: '86%',
            }}
          >
            {q.slice(0, qLen)}
          </div>

          {/* AI streaming reply */}
          {frame >= 40 && (
            <div
              style={{
                alignSelf: 'flex-start',
                background: '#F1F5F9',
                color: '#0F172A',
                padding: '14px 16px',
                borderRadius: '18px 18px 18px 4px',
                fontSize: 15,
                fontWeight: 600,
                lineHeight: 1.45,
                border: '1px solid #CBD5E1',
                maxWidth: '92%',
              }}
            >
              {a.slice(0, aLen)}
              {aLen < a.length && <span style={{ color: '#0F766E' }}>▍</span>}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Phase B (120..240): Tema Dinamis WITA & 14 SKB (0-Egress) + Lite Mode PWA
  const f = frame - 120;
  const themeIdx = f < 40 ? 0 : f < 80 ? 1 : 2;
  const themes = [
    {
      label: 'Pagi Cerah • 07:15 WITA',
      bg: 'linear-gradient(135deg, #0EA5E9, #14B8A6)',
      tag: 'Atmosfer Harian Otomatis',
    },
    {
      label: 'Sore Hangat • 16:30 WITA',
      bg: 'linear-gradient(135deg, #F59E0B, #EA580C)',
      tag: 'Adaptasi Cahaya Real-Time',
    },
    {
      label: '14 Hari Besar SKB Nasional',
      bg: 'linear-gradient(135deg, #0F766E, #7C3AED)',
      tag: 'Animasi Meriah 0-Egress',
    },
  ];
  const cur = themes[themeIdx];
  const liteOn = f >= 62;

  return (
    <div
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        height: '100%',
        position: 'relative',
      }}
    >
      {/* Dynamic Atmosphere Live Switcher */}
      <div
        style={{
          ...cardStyle,
          background: cur.bg,
          color: '#FFFFFF',
          border: 'none',
          height: 230,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            alignSelf: 'flex-start',
            background: 'rgba(255,255,255,0.22)',
            padding: '6px 12px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {cur.tag}
        </div>
        <div>
          <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.15 }}>
            {cur.label}
          </div>
          <div style={{ fontSize: 14, opacity: 0.92, marginTop: 6 }}>
            Tanpa beban bandwidth • Smooth 60fps di semua perangkat
          </div>
        </div>
      </div>

      {/* Lite Mode & Multi-DB Toggle Card */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0F172A' }}>
              Mode Ringan (Lite PWA)
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B' }}>
              Hemat kuota & instan di HP spek rendah
            </div>
          </div>
          <div
            style={{
              width: 62,
              height: 34,
              borderRadius: 999,
              background: liteOn ? '#10B981' : '#CBD5E1',
              padding: 4,
              display: 'flex',
              justifyContent: liteOn ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: '#FFFFFF',
              }}
            />
          </div>
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: '#F0FDF4',
            border: '1px solid #BBF7D0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 800, color: '#065F46' }}>
            Multi-Database Cloud Auto-Sync
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              fontWeight: 900,
              color: '#059669',
            }}
          >
            0.2s ✓
          </span>
        </div>
      </div>

      <TouchCursor x={465} y={325} tapFrame={62} appearFrame={40} hideFrame={92} />
      <ToastBanner showAt={68} text="Mode Ringan Aktif • Hemat Kuota & Ultra Cepat ⚡" />
    </div>
  );
};
