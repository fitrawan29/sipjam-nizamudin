export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type TargetBlokType = 'sekolah' | 'angkatan' | 'kelas' | 'guru';
export type ModeBlokType = 'blok_kbm' | 'penyesuaian_jam' | 'keduanya';

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      absensi: {
        Row: {
          created_at: string | null
          diubah_oleh: string
          id: string
          kelas: string
          keterangan: string | null
          log_perubahan: string[] | null
          nama_siswa: string
          nisn: string
          sekolah_id: string
          siswa_id: string | null
          status: string
          sumber_perubahan: string
          tanggal: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          diubah_oleh: string
          id?: string
          kelas: string
          keterangan?: string | null
          log_perubahan?: string[] | null
          nama_siswa: string
          nisn: string
          sekolah_id?: string
          siswa_id?: string | null
          status: string
          sumber_perubahan: string
          tanggal: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          diubah_oleh?: string
          id?: string
          kelas?: string
          keterangan?: string | null
          log_perubahan?: string[] | null
          nama_siswa?: string
          nisn?: string
          sekolah_id?: string
          siswa_id?: string | null
          status?: string
          sumber_perubahan?: string
          tanggal?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "absensi_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      asesmen_kolom: {
        Row: {
          bobot: number | null
          created_at: string | null
          id: string
          jenis_sumatif: string | null
          kategori: string
          kelas: string | null
          keterangan: string | null
          kode_mapel?: string | null
          nama: string
          nama_mapel: string | null
          sekolah_id: string
          semester: string | null
          tahun_ajaran: string | null
          tp_id: string | null
          updated_at: string | null
          urutan: number
        }
        Insert: {
          bobot?: number | null
          created_at?: string | null
          id?: string
          jenis_sumatif?: string | null
          kategori: string
          kelas?: string | null
          keterangan?: string | null
          kode_mapel?: string | null
          nama: string
          nama_mapel?: string | null
          sekolah_id?: string
          semester?: string | null
          tahun_ajaran?: string | null
          tp_id?: string | null
          updated_at?: string | null
          urutan?: number
        }
        Update: {
          bobot?: number | null
          created_at?: string | null
          id?: string
          jenis_sumatif?: string | null
          kategori?: string
          kelas?: string | null
          keterangan?: string | null
          kode_mapel?: string | null
          nama?: string
          nama_mapel?: string | null
          sekolah_id?: string
          semester?: string | null
          tahun_ajaran?: string | null
          tp_id?: string | null
          updated_at?: string | null
          urutan?: number
        }
        Relationships: [
          {
            foreignKeyName: "asesmen_kolom_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asesmen_kolom_tp_id_fkey"
            columns: ["tp_id"]
            isOneToOne: false
            referencedRelation: "tujuan_pembelajaran"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_dokumen: {
        Row: {
          catatan_admin: string | null
          id: string
          jenis_dokumen: string | null
          judul: string | null
          kelas: string | null
          link_file: string | null
          mapel: string | null
          nama_guru: string | null
          sekolah_id: string
          status_verifikasi: string | null
          syarat_id: string | null
          timestamp: string | null
        }
        Insert: {
          catatan_admin?: string | null
          id: string
          jenis_dokumen?: string | null
          judul?: string | null
          kelas?: string | null
          link_file?: string | null
          mapel?: string | null
          nama_guru?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          syarat_id?: string | null
          timestamp?: string | null
        }
        Update: {
          catatan_admin?: string | null
          id?: string
          jenis_dokumen?: string | null
          judul?: string | null
          kelas?: string | null
          link_file?: string | null
          mapel?: string | null
          nama_guru?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          syarat_id?: string | null
          timestamp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_dokumen_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_dokumen_syarat_id_fkey"
            columns: ["syarat_id"]
            isOneToOne: false
            referencedRelation: "syarat_perangkat_pembelajaran"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          pesan: string
          recipient_id: string
          recipient_nama: string
          sekolah_id: string
          sender_id: string
          sender_nama: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          pesan: string
          recipient_id: string
          recipient_nama: string
          sekolah_id?: string
          sender_id: string
          sender_nama: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          pesan?: string
          recipient_id?: string
          recipient_nama?: string
          sekolah_id?: string
          sender_id?: string
          sender_nama?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      data_guru: {
        Row: {
          email: string | null
          id: string
          mata_pelajaran: string | null
          nama_guru: string | null
          nip: string | null
          no_hp: string | null
          sekolah_id: string
          status: string | null
          user_id: string | null
          wajib_hadir_hanya_mengajar: boolean | null
        }
        Insert: {
          email?: string | null
          id?: string
          mata_pelajaran?: string | null
          nama_guru?: string | null
          nip?: string | null
          no_hp?: string | null
          sekolah_id?: string
          status?: string | null
          user_id?: string | null
          wajib_hadir_hanya_mengajar?: boolean | null
        }
        Update: {
          email?: string | null
          id?: string
          mata_pelajaran?: string | null
          nama_guru?: string | null
          nip?: string | null
          no_hp?: string | null
          sekolah_id?: string
          status?: string | null
          user_id?: string | null
          wajib_hadir_hanya_mengajar?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "data_guru_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_guru_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      data_mapel: {
        Row: {
          id: string
          kategori: string | null
          kelompok: string | null
          kode_induk?: string | null
          kode_mapel: string | null
          nama_mapel: string | null
          nama_mata_pelajaran: string | null
          nama_resmi?: string | null
          sekolah_id: string
          tingkat?: string | null
        }
        Insert: {
          id: string
          kategori?: string | null
          kelompok?: string | null
          kode_induk?: string | null
          kode_mapel?: string | null
          nama_mapel?: string | null
          nama_mata_pelajaran?: string | null
          nama_resmi?: string | null
          sekolah_id?: string
          tingkat?: string | null
        }
        Update: {
          id?: string
          kategori?: string | null
          kelompok?: string | null
          kode_induk?: string | null
          kode_mapel?: string | null
          nama_mapel?: string | null
          nama_mata_pelajaran?: string | null
          nama_resmi?: string | null
          sekolah_id?: string
          tingkat?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_mapel_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      data_siswa: {
        Row: {
          agama: string | null
          alamat: string | null
          alamat_ortu: string | null
          alamat_wali: string | null
          anak_ke: string | null
          diterima_kelas: string | null
          diterima_tanggal: string | null
          gender: string | null
          id: string
          kelas: string | null
          nama_ayah: string | null
          nama_ibu: string | null
          nama_siswa: string | null
          nama_wali: string | null
          nis: string | null
          nisn: string | null
          no_hp_ortu: string | null
          pekerjaan_ayah: string | null
          pekerjaan_ibu: string | null
          pekerjaan_wali: string | null
          qr_code: string | null
          sekolah_asal: string | null
          sekolah_id: string
          status: string | null
          status_keluarga: string | null
          tanggal_lahir: string | null
          telp_wali: string | null
          tempat_lahir: string | null
        }
        Insert: {
          agama?: string | null
          alamat?: string | null
          alamat_ortu?: string | null
          alamat_wali?: string | null
          anak_ke?: string | null
          diterima_kelas?: string | null
          diterima_tanggal?: string | null
          gender?: string | null
          id?: string
          kelas?: string | null
          nama_ayah?: string | null
          nama_ibu?: string | null
          nama_siswa?: string | null
          nama_wali?: string | null
          nis?: string | null
          nisn?: string | null
          no_hp_ortu?: string | null
          pekerjaan_ayah?: string | null
          pekerjaan_ibu?: string | null
          pekerjaan_wali?: string | null
          qr_code?: string | null
          sekolah_asal?: string | null
          sekolah_id?: string
          status?: string | null
          status_keluarga?: string | null
          tanggal_lahir?: string | null
          telp_wali?: string | null
          tempat_lahir?: string | null
        }
        Update: {
          agama?: string | null
          alamat?: string | null
          alamat_ortu?: string | null
          alamat_wali?: string | null
          anak_ke?: string | null
          diterima_kelas?: string | null
          diterima_tanggal?: string | null
          gender?: string | null
          id?: string
          kelas?: string | null
          nama_ayah?: string | null
          nama_ibu?: string | null
          nama_siswa?: string | null
          nama_wali?: string | null
          nis?: string | null
          nisn?: string | null
          no_hp_ortu?: string | null
          pekerjaan_ayah?: string | null
          pekerjaan_ibu?: string | null
          pekerjaan_wali?: string | null
          qr_code?: string | null
          sekolah_asal?: string | null
          sekolah_id?: string
          status?: string | null
          status_keluarga?: string | null
          tanggal_lahir?: string | null
          telp_wali?: string | null
          tempat_lahir?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_siswa_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      guru_mapel: {
        Row: {
          created_at: string | null
          guru_id: string | null
          id: string
          kelas: string
          kode_mapel?: string | null
          mapel_id: string | null
          mapel_singkat: string | null
          nama_guru: string
          nama_mapel: string
          nip: string
          sekolah_id: string
        }
        Insert: {
          created_at?: string | null
          guru_id?: string | null
          id?: string
          kelas: string
          kode_mapel?: string | null
          mapel_id?: string | null
          mapel_singkat?: string | null
          nama_guru: string
          nama_mapel: string
          nip: string
          sekolah_id?: string
        }
        Update: {
          created_at?: string | null
          guru_id?: string | null
          id?: string
          kelas?: string
          kode_mapel?: string | null
          mapel_id?: string | null
          mapel_singkat?: string | null
          nama_guru?: string
          nama_mapel?: string
          nip?: string
          sekolah_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guru_mapel_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guru_mapel_mapel_id_fkey"
            columns: ["mapel_id"]
            isOneToOne: false
            referencedRelation: "data_mapel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guru_mapel_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      jadwal_pelajaran: {
        Row: {
          hari: string | null
          id: string
          jam_mulai: string | null
          jam_selesai: string | null
          kelas: string | null
          kode_mapel?: string | null
          mapel: string | null
          mata_pelajaran: string | null
          nama_guru: string | null
          sekolah_id: string
          user_id: string | null
        }
        Insert: {
          hari?: string | null
          id: string
          jam_mulai?: string | null
          jam_selesai?: string | null
          kelas?: string | null
          kode_mapel?: string | null
          mapel?: string | null
          mata_pelajaran?: string | null
          nama_guru?: string | null
          sekolah_id?: string
          user_id?: string | null
        }
        Update: {
          hari?: string | null
          id?: string
          jam_mulai?: string | null
          jam_selesai?: string | null
          kelas?: string | null
          kode_mapel?: string | null
          mapel?: string | null
          mata_pelajaran?: string | null
          nama_guru?: string | null
          sekolah_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jadwal_pelajaran_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jadwal_pelajaran_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      jadwal_piket: {
        Row: {
          daftar_guru: string | null
          hari: string | null
          id: string
          sekolah_id: string
        }
        Insert: {
          daftar_guru?: string | null
          hari?: string | null
          id?: string
          sekolah_id?: string
        }
        Update: {
          daftar_guru?: string | null
          hari?: string | null
          id?: string
          sekolah_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jadwal_piket_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      jurnal_pembelajaran: {
        Row: {
          absensi_siswa: string | null
          alasan_penolakan: string | null
          catatan_admin: string | null
          catatan_khusus_siswa: string | null
          catatan_refleksi: string | null
          detail_absen: string | null
          foto_kegiatan: string | null
          id: string
          jam_ke: string | null
          kegiatan: string | null
          kegiatan_pembelajaran?: string | null
          kehadiran_murid: string | null
          kelas: string | null
          keterangan: string | null
          kktp: string | null
          kode_mapel?: string | null
          konten: string | null
          latitude: number | null
          link_bukti_foto: string | null
          lokasi: string | null
          lokasi_kbm: string | null
          longitude: number | null
          mapel: string | null
          materi: string | null
          materi_kegiatan?: string | null
          materi_pembelajaran: string | null
          nama_guru: string | null
          pertemuan_ke: string | null
          refleksi: string | null
          sekolah_id: string
          status_verifikasi: string | null
          tanggal: string | null
          timestamp: string | null
          tujuan_pembelajaran: string | null
          user_id: string | null
          waktu_upload: string | null
        }
        Insert: {
          absensi_siswa?: string | null
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          catatan_khusus_siswa?: string | null
          catatan_refleksi?: string | null
          detail_absen?: string | null
          foto_kegiatan?: string | null
          id?: string
          jam_ke?: string | null
          kegiatan?: string | null
          kegiatan_pembelajaran?: string | null
          kehadiran_murid?: string | null
          kelas?: string | null
          keterangan?: string | null
          kktp?: string | null
          kode_mapel?: string | null
          konten?: string | null
          latitude?: number | null
          link_bukti_foto?: string | null
          lokasi?: string | null
          lokasi_kbm?: string | null
          longitude?: number | null
          mapel?: string | null
          materi?: string | null
          materi_kegiatan?: string | null
          materi_pembelajaran?: string | null
          nama_guru?: string | null
          pertemuan_ke?: string | null
          refleksi?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal?: string | null
          timestamp?: string | null
          tujuan_pembelajaran?: string | null
          user_id?: string | null
          waktu_upload?: string | null
        }
        Update: {
          absensi_siswa?: string | null
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          catatan_khusus_siswa?: string | null
          catatan_refleksi?: string | null
          detail_absen?: string | null
          foto_kegiatan?: string | null
          id?: string
          jam_ke?: string | null
          kegiatan?: string | null
          kegiatan_pembelajaran?: string | null
          kehadiran_murid?: string | null
          kelas?: string | null
          keterangan?: string | null
          kktp?: string | null
          kode_mapel?: string | null
          konten?: string | null
          latitude?: number | null
          link_bukti_foto?: string | null
          lokasi?: string | null
          lokasi_kbm?: string | null
          longitude?: number | null
          mapel?: string | null
          materi?: string | null
          materi_kegiatan?: string | null
          materi_pembelajaran?: string | null
          nama_guru?: string | null
          pertemuan_ke?: string | null
          refleksi?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal?: string | null
          timestamp?: string | null
          tujuan_pembelajaran?: string | null
          user_id?: string | null
          waktu_upload?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jurnal_pembelajaran_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jurnal_pembelajaran_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      catatan_khusus_bk: {
        Row: {
          catatan: string
          created_at: string | null
          ditangani_oleh: string | null
          guru_id: string | null
          id: string
          jurnal_bk_id: string | null
          jurnal_id: string | null
          kategori: string
          kelas: string
          mapel: string
          nama_guru: string
          nama_siswa_ringkas: string
          peserta_didik: Json
          sekolah_id: string
          status_bk: string
          tanggal: string
          tindak_lanjut_bk: string | null
          updated_at: string | null
        }
        Insert: {
          catatan: string
          created_at?: string | null
          ditangani_oleh?: string | null
          guru_id?: string | null
          id?: string
          jurnal_bk_id?: string | null
          jurnal_id?: string | null
          kategori: string
          kelas: string
          mapel: string
          nama_guru: string
          nama_siswa_ringkas: string
          peserta_didik?: Json
          sekolah_id: string
          status_bk?: string
          tanggal?: string
          tindak_lanjut_bk?: string | null
          updated_at?: string | null
        }
        Update: {
          catatan?: string
          created_at?: string | null
          ditangani_oleh?: string | null
          guru_id?: string | null
          id?: string
          jurnal_bk_id?: string | null
          jurnal_id?: string | null
          kategori?: string
          kelas?: string
          mapel?: string
          nama_guru?: string
          nama_siswa_ringkas?: string
          peserta_didik?: Json
          sekolah_id?: string
          status_bk?: string
          tanggal?: string
          tindak_lanjut_bk?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catatan_khusus_bk_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catatan_khusus_bk_jurnal_id_fkey"
            columns: ["jurnal_id"]
            isOneToOne: false
            referencedRelation: "jurnal_pembelajaran"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catatan_khusus_bk_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      kalender_pendidikan: {
        Row: {
          id: string
          keterangan: string | null
          sekolah_id: string
          tanggal: string | null
          tanggal_mulai: string | null
          tanggal_selesai: string | null
          tipe: string | null
        }
        Insert: {
          id: string
          keterangan?: string | null
          sekolah_id?: string
          tanggal?: string | null
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          tipe?: string | null
        }
        Update: {
          id?: string
          keterangan?: string | null
          sekolah_id?: string
          tanggal?: string | null
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          tipe?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kalender_pendidikan_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      laporan_piket: {
        Row: {
          alasan_penolakan: string | null
          catatan_admin: string | null
          catatan_apel: string | null
          guru_pelapor: string | null
          id: string
          kehadiran_guru_piket: string | null
          link_foto: string | null
          rekap_absen_kelas: string | null
          sekolah_id: string
          status_verifikasi: string | null
          tanggal: string | null
          timestamp: string | null
          user_id: string | null
        }
        Insert: {
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          catatan_apel?: string | null
          guru_pelapor?: string | null
          id: string
          kehadiran_guru_piket?: string | null
          link_foto?: string | null
          rekap_absen_kelas?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal?: string | null
          timestamp?: string | null
          user_id?: string | null
        }
        Update: {
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          catatan_apel?: string | null
          guru_pelapor?: string | null
          id?: string
          kehadiran_guru_piket?: string | null
          link_foto?: string | null
          rekap_absen_kelas?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal?: string | null
          timestamp?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "laporan_piket_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laporan_piket_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      nilai_siswa: {
        Row: {
          asesmen_id: string
          catatan: string | null
          created_at: string | null
          id: string
          kelas: string
          kode_mapel?: string | null
          mapel: string
          nama_guru: string
          nama_siswa: string
          nilai: number | null
          nisn: string
          sekolah_id: string
          siswa_id: string | null
          tp_id: string | null
          updated_at: string | null
        }
        Insert: {
          asesmen_id: string
          catatan?: string | null
          created_at?: string | null
          id?: string
          kelas: string
          kode_mapel?: string | null
          mapel: string
          nama_guru: string
          nama_siswa: string
          nilai?: number | null
          nisn: string
          sekolah_id?: string
          siswa_id?: string | null
          tp_id?: string | null
          updated_at?: string | null
        }
        Update: {
          asesmen_id?: string
          catatan?: string | null
          created_at?: string | null
          id?: string
          kelas?: string
          kode_mapel?: string | null
          mapel?: string
          nama_guru?: string
          nama_siswa?: string
          nilai?: number | null
          nisn?: string
          sekolah_id?: string
          siswa_id?: string | null
          tp_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nilai_siswa_asesmen_id_fkey"
            columns: ["asesmen_id"]
            isOneToOne: false
            referencedRelation: "asesmen_kolom"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nilai_siswa_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nilai_siswa_tp_id_fkey"
            columns: ["tp_id"]
            isOneToOne: false
            referencedRelation: "tujuan_pembelajaran"
            referencedColumns: ["id"]
          },
        ]
      }
      pengaturan: {
        Row: {
          aturan_kehadiran_guru: string | null
          email_tujuan_upload: string | null
          guru_hanya_mengajar: string | null
          id: string
          jam_pulang_jumat: string | null
          key: string | null
          sekolah_id: string
          value: string | null
        }
        Insert: {
          aturan_kehadiran_guru?: string | null
          email_tujuan_upload?: string | null
          guru_hanya_mengajar?: string | null
          id?: string
          jam_pulang_jumat?: string | null
          key?: string | null
          sekolah_id?: string
          value?: string | null
        }
        Update: {
          aturan_kehadiran_guru?: string | null
          email_tujuan_upload?: string | null
          guru_hanya_mengajar?: string | null
          id?: string
          jam_pulang_jumat?: string | null
          key?: string | null
          sekolah_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pengaturan_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      pengumuman: {
        Row: {
          created_at: string | null
          id: string
          is_pinned: boolean | null
          judul: string
          konten: string
          lampiran_url: string | null
          mode: string
          penulis_nama: string
          penulis_role: string
          sasaran: string
          sekolah_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          judul: string
          konten: string
          lampiran_url?: string | null
          mode?: string
          penulis_nama: string
          penulis_role?: string
          sasaran?: string
          sekolah_id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          judul?: string
          konten?: string
          lampiran_url?: string | null
          mode?: string
          penulis_nama?: string
          penulis_role?: string
          sasaran?: string
          sekolah_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pengumuman_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      pengumuman_dibaca: {
        Row: {
          id: string
          pengumuman_id: string
          read_at: string | null
          sekolah_id: string
          user_id: string
        }
        Insert: {
          id?: string
          pengumuman_id: string
          read_at?: string | null
          sekolah_id?: string
          user_id: string
        }
        Update: {
          id?: string
          pengumuman_id?: string
          read_at?: string | null
          sekolah_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pengumuman_dibaca_pengumuman_id_fkey"
            columns: ["pengumuman_id"]
            isOneToOne: false
            referencedRelation: "pengumuman"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pengumuman_dibaca_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      pengumuman_tanggapan: {
        Row: {
          created_at: string | null
          id: string
          komentar: string
          pengumuman_id: string
          sekolah_id: string
          user_nama: string
          user_role: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          komentar: string
          pengumuman_id: string
          sekolah_id?: string
          user_nama: string
          user_role: string
        }
        Update: {
          created_at?: string | null
          id?: string
          komentar?: string
          pengumuman_id?: string
          sekolah_id?: string
          user_nama?: string
          user_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "pengumuman_tanggapan_pengumuman_id_fkey"
            columns: ["pengumuman_id"]
            isOneToOne: false
            referencedRelation: "pengumuman"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pengumuman_tanggapan_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      penugasan_piket: {
        Row: {
          created_at: string | null
          guru_id: string | null
          guru_nama: string | null
          guru_nip: string | null
          hari: string
          id: string
          kelas: string | null
          sekolah_id: string
          siswa_nama: string | null
          siswa_nisn: string | null
          tahun_ajaran: string | null
          tipe_petugas: string
        }
        Insert: {
          created_at?: string | null
          guru_id?: string | null
          guru_nama?: string | null
          guru_nip?: string | null
          hari: string
          id?: string
          kelas?: string | null
          sekolah_id?: string
          siswa_nama?: string | null
          siswa_nisn?: string | null
          tahun_ajaran?: string | null
          tipe_petugas?: string
        }
        Update: {
          created_at?: string | null
          guru_id?: string | null
          guru_nama?: string | null
          guru_nip?: string | null
          hari?: string
          id?: string
          kelas?: string | null
          sekolah_id?: string
          siswa_nama?: string | null
          siswa_nisn?: string | null
          tahun_ajaran?: string | null
          tipe_petugas?: string
        }
        Relationships: [
          {
            foreignKeyName: "penugasan_piket_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "penugasan_piket_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      presensi_guru: {
        Row: {
          alasan_penolakan: string | null
          catatan_admin: string | null
          detail_izin: string | null
          durasi_hari: number | null
          id: string
          is_auto_checkout: boolean | null
          jarak: string | null
          jenis_presensi: string | null
          keterlambatan_detik: number | null
          latitude: number | null
          link_bukti: string | null
          lokasi: string | null
          longitude: number | null
          memerlukan_persetujuan_admin: boolean | null
          nama_guru: string | null
          sekolah_id: string
          status_verifikasi: string | null
          tanggal_mulai: string | null
          tanggal_selesai: string | null
          timestamp: string | null
          tipe_absen: string | null
          user_id: string | null
        }
        Insert: {
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          detail_izin?: string | null
          durasi_hari?: number | null
          id?: string
          is_auto_checkout?: boolean | null
          jarak?: string | null
          jenis_presensi?: string | null
          keterlambatan_detik?: number | null
          latitude?: number | null
          link_bukti?: string | null
          lokasi?: string | null
          longitude?: number | null
          memerlukan_persetujuan_admin?: boolean | null
          nama_guru?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          timestamp?: string | null
          tipe_absen?: string | null
          user_id?: string | null
        }
        Update: {
          alasan_penolakan?: string | null
          catatan_admin?: string | null
          detail_izin?: string | null
          durasi_hari?: number | null
          id?: string
          is_auto_checkout?: boolean | null
          jarak?: string | null
          jenis_presensi?: string | null
          keterlambatan_detik?: number | null
          latitude?: number | null
          link_bukti?: string | null
          lokasi?: string | null
          longitude?: number | null
          memerlukan_persetujuan_admin?: boolean | null
          nama_guru?: string | null
          sekolah_id?: string
          status_verifikasi?: string | null
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          timestamp?: string | null
          tipe_absen?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presensi_guru_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presensi_guru_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      presensi_siswa: {
        Row: {
          created_at: string
          device_id: string | null
          id: string
          jam: string
          kelas: string
          nama_siswa: string
          nisn: string | null
          sekolah_id: string
          siswa_id: string
          status: string
          tanggal: string
          timestamp: string
        }
        Insert: {
          created_at?: string
          device_id?: string | null
          id?: string
          jam?: string
          kelas: string
          nama_siswa: string
          nisn?: string | null
          sekolah_id: string
          siswa_id: string
          status: string
          tanggal?: string
          timestamp?: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          id?: string
          jam?: string
          kelas?: string
          nama_siswa?: string
          nisn?: string | null
          sekolah_id?: string
          siswa_id?: string
          status?: string
          tanggal?: string
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "presensi_siswa_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presensi_siswa_siswa_id_fkey"
            columns: ["siswa_id"]
            isOneToOne: false
            referencedRelation: "data_siswa"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          sekolah_id: string | null
          updated_at: string | null
          user_agent: string | null
          user_id: string | null
          user_nama: string | null
          user_role: string | null
        }
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          sekolah_id?: string | null
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_nama?: string | null
          user_role?: string | null
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          sekolah_id?: string | null
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_nama?: string | null
          user_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      riwayat_backup: {
        Row: {
          id: string
          keterangan: string | null
          link_file: string | null
          sekolah_id: string
          status: string | null
          tahun_backup: string | null
          timestamp: string | null
        }
        Insert: {
          id: string
          keterangan?: string | null
          link_file?: string | null
          sekolah_id?: string
          status?: string | null
          tahun_backup?: string | null
          timestamp?: string | null
        }
        Update: {
          id?: string
          keterangan?: string | null
          link_file?: string | null
          sekolah_id?: string
          status?: string | null
          tahun_backup?: string | null
          timestamp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riwayat_backup_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      sekolah: {
        Row: {
          alamat: string | null
          created_at: string | null
          email: string | null
          id: string
          kota_kabupaten: string | null
          logo_kanan_url: string | null
          logo_kiri_url: string | null
          logo_url: string | null
          mode_jurnal: string | null
          mode_presensi_siswa: 'qr' | 'manual' | string
          nama: string
          nama_kepala_sekolah: string | null
          nip_kepala_sekolah: string | null
          status_kepala_sekolah?: string | null
          npsn: string | null
          provinsi: string | null
          status: string
          telepon: string | null
          updated_at: string | null
          website: string | null
          vercel_url?: string | null
          supabase_url?: string | null
          supabase_anon_key?: string | null
        }
        Insert: {
          alamat?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          kota_kabupaten?: string | null
          logo_kanan_url?: string | null
          logo_kiri_url?: string | null
          logo_url?: string | null
          mode_jurnal?: string | null
          mode_presensi_siswa?: 'qr' | 'manual' | string
          nama: string
          nama_kepala_sekolah?: string | null
          nip_kepala_sekolah?: string | null
          status_kepala_sekolah?: string | null
          npsn?: string | null
          provinsi?: string | null
          status?: string
          telepon?: string | null
          updated_at?: string | null
          website?: string | null
          vercel_url?: string | null
          supabase_url?: string | null
          supabase_anon_key?: string | null
        }
        Update: {
          alamat?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          kota_kabupaten?: string | null
          logo_kanan_url?: string | null
          logo_kiri_url?: string | null
          logo_url?: string | null
          mode_jurnal?: string | null
          mode_presensi_siswa?: 'qr' | 'manual' | string
          nama?: string
          nama_kepala_sekolah?: string | null
          nip_kepala_sekolah?: string | null
          status_kepala_sekolah?: string | null
          npsn?: string | null
          provinsi?: string | null
          status?: string
          telepon?: string | null
          updated_at?: string | null
          website?: string | null
          vercel_url?: string | null
          supabase_url?: string | null
          supabase_anon_key?: string | null
        }
        Relationships: []
      }
      sekolah_registry: {
        Row: {
          created_at: string | null
          id: string
          kota_kabupaten: string | null
          nama: string
          npsn: string | null
          provinsi: string | null
          status: string
          supabase_anon_key: string | null
          supabase_url: string | null
          updated_at: string | null
          vercel_url: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          kota_kabupaten?: string | null
          nama: string
          npsn?: string | null
          provinsi?: string | null
          status?: string
          supabase_anon_key?: string | null
          supabase_url?: string | null
          updated_at?: string | null
          vercel_url?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          kota_kabupaten?: string | null
          nama?: string
          npsn?: string | null
          provinsi?: string | null
          status?: string
          supabase_anon_key?: string | null
          supabase_url?: string | null
          updated_at?: string | null
          vercel_url?: string | null
        }
        Relationships: []
      }
      sistem_blok: {
        Row: {
          created_at: string
          deskripsi: string | null
          id: string
          is_full_day: boolean
          jam_mulai: string | null
          jam_selesai: string | null
          mode_blok?: ModeBlokType
          nama_kegiatan: string
          override_jam_datang_akhir?: string | null
          override_jam_datang_batas?: string | null
          override_jam_datang_mulai?: string | null
          override_jam_pulang_akhir?: string | null
          override_jam_pulang_mulai?: string | null
          sekolah_id: string
          tanggal_mulai: string
          tanggal_selesai: string
          target_angkatan: string | null
          target_guru_id: string | null
          target_guru_nama: string | null
          target_guru_nip: string | null
          target_kelas: string | null
          tipe_target: TargetBlokType
          updated_at: string
        }
        Insert: {
          created_at?: string
          deskripsi?: string | null
          id?: string
          is_full_day?: boolean
          jam_mulai?: string | null
          jam_selesai?: string | null
          mode_blok?: ModeBlokType
          nama_kegiatan: string
          override_jam_datang_akhir?: string | null
          override_jam_datang_batas?: string | null
          override_jam_datang_mulai?: string | null
          override_jam_pulang_akhir?: string | null
          override_jam_pulang_mulai?: string | null
          sekolah_id?: string
          tanggal_mulai: string
          tanggal_selesai: string
          target_angkatan?: string | null
          target_guru_id?: string | null
          target_guru_nama?: string | null
          target_guru_nip?: string | null
          target_kelas?: string | null
          tipe_target?: TargetBlokType
          updated_at?: string
        }
        Update: {
          created_at?: string
          deskripsi?: string | null
          id?: string
          is_full_day?: boolean
          jam_mulai?: string | null
          jam_selesai?: string | null
          mode_blok?: ModeBlokType
          nama_kegiatan?: string
          override_jam_datang_akhir?: string | null
          override_jam_datang_batas?: string | null
          override_jam_datang_mulai?: string | null
          override_jam_pulang_akhir?: string | null
          override_jam_pulang_mulai?: string | null
          sekolah_id?: string
          tanggal_mulai?: string
          tanggal_selesai?: string
          target_angkatan?: string | null
          target_guru_id?: string | null
          target_guru_nama?: string | null
          target_guru_nip?: string | null
          target_kelas?: string | null
          tipe_target?: TargetBlokType
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistem_blok_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistem_blok_target_guru_id_fkey"
            columns: ["target_guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
        ]
      }
      syarat_perangkat_pembelajaran: {
        Row: {
          created_at: string
          deskripsi: string | null
          format_dokumen: string
          id: string
          kode_dokumen: string
          nama_dokumen: string
          nama_mapel: string
          sekolah_id: string
          updated_at: string
          urutan: number
          wajib: boolean
        }
        Insert: {
          created_at?: string
          deskripsi?: string | null
          format_dokumen?: string
          id?: string
          kode_dokumen: string
          nama_dokumen: string
          nama_mapel?: string
          sekolah_id?: string
          updated_at?: string
          urutan?: number
          wajib?: boolean
        }
        Update: {
          created_at?: string
          deskripsi?: string | null
          format_dokumen?: string
          id?: string
          kode_dokumen?: string
          nama_dokumen?: string
          nama_mapel?: string
          sekolah_id?: string
          updated_at?: string
          urutan?: number
          wajib?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "syarat_perangkat_pembelajaran_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      capaian_pembelajaran: {
        Row: {
          id: string
          sekolah_id: string
          guru_mapel_id: string | null
          kode_mapel?: string | null
          nama_mapel: string
          kelas: string
          semester: string
          tahun_ajaran: string
          kode_cp: string
          deskripsi: string
          urutan: number
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          sekolah_id?: string
          guru_mapel_id?: string | null
          kode_mapel?: string | null
          nama_mapel: string
          kelas: string
          semester?: string
          tahun_ajaran?: string
          kode_cp: string
          deskripsi: string
          urutan?: number
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          sekolah_id?: string
          guru_mapel_id?: string | null
          kode_mapel?: string | null
          nama_mapel?: string
          kelas?: string
          semester?: string
          tahun_ajaran?: string
          kode_cp?: string
          deskripsi?: string
          urutan?: number
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "capaian_pembelajaran_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capaian_pembelajaran_guru_mapel_id_fkey"
            columns: ["guru_mapel_id"]
            isOneToOne: false
            referencedRelation: "guru_mapel"
            referencedColumns: ["id"]
          },
        ]
      }

      tujuan_pembelajaran: {
        Row: {
          cp_id: string | null
          created_at: string | null
          deskripsi: string
          guru_id: string | null
          id: string
          kelas: string
          kode_mapel?: string | null
          kode_tp: string
          mapel_id: string | null
          nama_guru: string
          nama_mapel: string
          sekolah_id: string
          semester: string
          tahun_ajaran: string
          updated_at: string | null
          urutan: number
        }
        Insert: {
          cp_id?: string | null
          created_at?: string | null
          deskripsi: string
          guru_id?: string | null
          id?: string
          kelas: string
          kode_mapel?: string | null
          kode_tp: string
          mapel_id?: string | null
          nama_guru: string
          nama_mapel: string
          sekolah_id?: string
          semester?: string
          tahun_ajaran?: string
          updated_at?: string | null
          urutan?: number
        }
        Update: {
          cp_id?: string | null
          created_at?: string | null
          deskripsi?: string
          guru_id?: string | null
          id?: string
          kelas?: string
          kode_mapel?: string | null
          kode_tp?: string
          mapel_id?: string | null
          nama_guru?: string
          nama_mapel?: string
          sekolah_id?: string
          semester?: string
          tahun_ajaran?: string
          updated_at?: string | null
          urutan?: number
        }
        Relationships: [
          {
            foreignKeyName: "tujuan_pembelajaran_cp_id_fkey"
            columns: ["cp_id"]
            isOneToOne: false
            referencedRelation: "capaian_pembelajaran"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tujuan_pembelajaran_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tujuan_pembelajaran_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar: string | null
          id: string
          kota_kabupaten: string | null
          nama: string | null
          password: string | null
          role: string | null
          sekolah_id: string | null
          session_token: string | null
          username: string | null
        }
        Insert: {
          avatar?: string | null
          id?: string
          kota_kabupaten?: string | null
          nama?: string | null
          password?: string | null
          role?: string | null
          sekolah_id?: string | null
          session_token?: string | null
          username?: string | null
        }
        Update: {
          avatar?: string | null
          id?: string
          kota_kabupaten?: string | null
          nama?: string | null
          password?: string | null
          role?: string | null
          sekolah_id?: string | null
          session_token?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      wali_kelas: {
        Row: {
          created_at: string | null
          guru_id: string | null
          id: string
          kelas: string
          nama_guru: string
          nip: string | null
          sekolah_id: string
          tahun_ajaran: string | null
        }
        Insert: {
          created_at?: string | null
          guru_id?: string | null
          id?: string
          kelas: string
          nama_guru: string
          nip?: string | null
          sekolah_id?: string
          tahun_ajaran?: string | null
        }
        Update: {
          created_at?: string | null
          guru_id?: string | null
          id?: string
          kelas?: string
          nama_guru?: string
          nip?: string | null
          sekolah_id?: string
          tahun_ajaran?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wali_kelas_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wali_kelas_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      piket_form_lock: {
        Row: {
          expires_at: string
          form_type: string
          id: string
          locked_at: string
          locked_by_user_id: string
          locked_by_user_name: string
          sekolah_id: string
          tanggal: string
        }
        Insert: {
          expires_at: string
          form_type?: string
          id?: string
          locked_at?: string
          locked_by_user_id: string
          locked_by_user_name: string
          sekolah_id: string
          tanggal: string
        }
        Update: {
          expires_at?: string
          form_type?: string
          id?: string
          locked_at?: string
          locked_by_user_id?: string
          locked_by_user_name?: string
          sekolah_id?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "piket_form_lock_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
      orang_tua_siswa: {
        Row: {
          created_at: string | null
          hubungan: string
          id: string
          sekolah_id: string
          siswa_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          hubungan?: string
          id?: string
          sekolah_id: string
          siswa_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          hubungan?: string
          id?: string
          sekolah_id?: string
          siswa_id?: string
          user_id?: string
        }
        Relationships: []
      }
      kolaborasi_topik: {
        Row: {
          created_at: string | null
          dibuat_oleh_id: string | null
          dibuat_oleh_nama: string
          dibuat_oleh_role: string
          id: string
          judul: string
          kategori: string
          kelas: string
          last_message_at: string | null
          sekolah_id: string
          siswa_id: string
          status: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          dibuat_oleh_id?: string | null
          dibuat_oleh_nama: string
          dibuat_oleh_role: string
          id?: string
          judul: string
          kategori?: string
          kelas: string
          last_message_at?: string | null
          sekolah_id: string
          siswa_id: string
          status?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          dibuat_oleh_id?: string | null
          dibuat_oleh_nama?: string
          dibuat_oleh_role?: string
          id?: string
          judul?: string
          kategori?: string
          kelas?: string
          last_message_at?: string | null
          sekolah_id?: string
          siswa_id?: string
          status?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      kolaborasi_pesan: {
        Row: {
          created_at: string | null
          id: string
          isi: string
          lampiran_url: string | null
          pengirim_id: string | null
          pengirim_nama: string
          pengirim_role: string
          sekolah_id: string
          topik_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          isi: string
          lampiran_url?: string | null
          pengirim_id?: string | null
          pengirim_nama: string
          pengirim_role: string
          sekolah_id: string
          topik_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          isi?: string
          lampiran_url?: string | null
          pengirim_id?: string | null
          pengirim_nama?: string
          pengirim_role?: string
          sekolah_id?: string
          topik_id?: string
        }
        Relationships: []
      }
      izin_siswa_ortu: {
        Row: {
          alasan: string
          catatan_guru: string | null
          created_at: string | null
          diproses_at: string | null
          diproses_oleh: string | null
          id: string
          jenis: string
          kelas: string
          lampiran_url: string | null
          nama_siswa: string
          nisn: string | null
          orang_tua_id: string | null
          orang_tua_nama: string
          sekolah_id: string
          siswa_id: string
          status: string
          tanggal_mulai: string
          tanggal_selesai: string
          updated_at: string | null
        }
        Insert: {
          alasan: string
          catatan_guru?: string | null
          created_at?: string | null
          diproses_at?: string | null
          diproses_oleh?: string | null
          id?: string
          jenis: string
          kelas: string
          lampiran_url?: string | null
          nama_siswa: string
          nisn?: string | null
          orang_tua_id?: string | null
          orang_tua_nama: string
          sekolah_id: string
          siswa_id: string
          status?: string
          tanggal_mulai: string
          tanggal_selesai: string
          updated_at?: string | null
        }
        Update: {
          alasan?: string
          catatan_guru?: string | null
          created_at?: string | null
          diproses_at?: string | null
          diproses_oleh?: string | null
          id?: string
          jenis?: string
          kelas?: string
          lampiran_url?: string | null
          nama_siswa?: string
          nisn?: string | null
          orang_tua_id?: string | null
          orang_tua_nama?: string
          sekolah_id?: string
          siswa_id?: string
          status?: string
          tanggal_mulai?: string
          tanggal_selesai?: string
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      guru_kelas: {
        Row: {
          guru_id: string | null
          kelas: string | null
          nama_guru: string | null
          nip: string | null
          sekolah_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guru_mapel_guru_id_fkey"
            columns: ["guru_id"]
            isOneToOne: false
            referencedRelation: "data_guru"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guru_mapel_sekolah_id_fkey"
            columns: ["sekolah_id"]
            isOneToOne: false
            referencedRelation: "sekolah"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_auth_user_id: { Args: never; Returns: string }
      get_auth_user_role: { Args: never; Returns: string }
      get_auth_user_sekolah_id: { Args: never; Returns: string }
      is_superadmin: { Args: never; Returns: boolean }
      update_user_profile: {
        Args: {
          p_avatar?: string
          p_nama?: string
          p_password?: string
          p_user_id: string
          p_username?: string
        }
        Returns: Json
      }
      verify_login: {
        Args: { p_password: string; p_username: string }
        Returns: {
          avatar: string | null
          id: string
          nama: string
          role: string
          sekolah_id: string
          session_token: string
          username: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const


// ==============================================================================
// Domain Entity Type Aliases for High Developer Ergonomics
// ==============================================================================
export type Sekolah = Tables<"sekolah">;
export type SekolahInsert = TablesInsert<"sekolah">;
export type SekolahUpdate = TablesUpdate<"sekolah">;

export type SekolahRegistry = Tables<"sekolah_registry">;
export type SekolahRegistryInsert = TablesInsert<"sekolah_registry">;
export type SekolahRegistryUpdate = TablesUpdate<"sekolah_registry">;

export type SistemBlok = Tables<"sistem_blok">;
export type SistemBlokInsert = TablesInsert<"sistem_blok">;
export type SistemBlokUpdate = TablesUpdate<"sistem_blok">;

export type PenugasanPiket = Tables<"penugasan_piket">;
export type PenugasanPiketInsert = TablesInsert<"penugasan_piket">;
export type PenugasanPiketUpdate = TablesUpdate<"penugasan_piket">;

export type Pengumuman = Tables<"pengumuman">;
export type PengumumanInsert = TablesInsert<"pengumuman">;
export type PengumumanUpdate = TablesUpdate<"pengumuman">;

export type PengumumanTanggapan = Tables<"pengumuman_tanggapan">;
export type PengumumanTanggapanInsert = TablesInsert<"pengumuman_tanggapan">;
export type PengumumanTanggapanUpdate = TablesUpdate<"pengumuman_tanggapan">;

export type BankDokumen = Tables<"bank_dokumen">;
export type BankDokumenInsert = TablesInsert<"bank_dokumen">;
export type BankDokumenUpdate = TablesUpdate<"bank_dokumen">;

export type DataGuru = Tables<"data_guru">;
export type DataGuruInsert = TablesInsert<"data_guru">;
export type DataGuruUpdate = TablesUpdate<"data_guru">;

export type DataMapel = Tables<"data_mapel">;
export type DataMapelInsert = TablesInsert<"data_mapel">;
export type DataMapelUpdate = TablesUpdate<"data_mapel">;

export type DataSiswa = Tables<"data_siswa">;
export type DataSiswaInsert = TablesInsert<"data_siswa">;
export type DataSiswaUpdate = TablesUpdate<"data_siswa">;

export type GuruMapel = Tables<"guru_mapel">;
export type GuruMapelInsert = TablesInsert<"guru_mapel">;
export type GuruMapelUpdate = TablesUpdate<"guru_mapel">;

export type JadwalPelajaran = Tables<"jadwal_pelajaran">;
export type JadwalPelajaranInsert = TablesInsert<"jadwal_pelajaran">;
export type JadwalPelajaranUpdate = TablesUpdate<"jadwal_pelajaran">;

export type JadwalPiket = Tables<"jadwal_piket">;
export type JadwalPiketInsert = TablesInsert<"jadwal_piket">;
export type JadwalPiketUpdate = TablesUpdate<"jadwal_piket">;

export type JurnalPembelajaran = Tables<"jurnal_pembelajaran">;
export type JurnalPembelajaranInsert = TablesInsert<"jurnal_pembelajaran">;
export type JurnalPembelajaranUpdate = TablesUpdate<"jurnal_pembelajaran">;

export type KalenderPendidikan = Tables<"kalender_pendidikan">;
export type KalenderPendidikanInsert = TablesInsert<"kalender_pendidikan">;
export type KalenderPendidikanUpdate = TablesUpdate<"kalender_pendidikan">;

export type LaporanPiket = Tables<"laporan_piket">;
export type LaporanPiketInsert = TablesInsert<"laporan_piket">;
export type LaporanPiketUpdate = TablesUpdate<"laporan_piket">;

export type Pengaturan = Tables<"pengaturan">;
export type PengaturanInsert = TablesInsert<"pengaturan">;
export type PengaturanUpdate = TablesUpdate<"pengaturan">;

export type PresensiGuru = Tables<"presensi_guru">;
export type PresensiGuruInsert = TablesInsert<"presensi_guru">;
export type PresensiGuruUpdate = TablesUpdate<"presensi_guru">;

export type PresensiSiswa = Tables<"presensi_siswa">;
export type PresensiSiswaInsert = TablesInsert<"presensi_siswa">;
export type PresensiSiswaUpdate = TablesUpdate<"presensi_siswa">;

export type RiwayatBackup = Tables<"riwayat_backup">;
export type RiwayatBackupInsert = TablesInsert<"riwayat_backup">;
export type RiwayatBackupUpdate = TablesUpdate<"riwayat_backup">;

export type User = Tables<"users">;
export type UserInsert = TablesInsert<"users">;
export type UserUpdate = TablesUpdate<"users">;

export type GuruKelas = Tables<"guru_kelas">;

// Comprehensive Feature Additions (Milestone 1)
export type WaliKelas = Tables<"wali_kelas">;
export type WaliKelasInsert = TablesInsert<"wali_kelas">;
export type WaliKelasUpdate = TablesUpdate<"wali_kelas">;

export type Absensi = Tables<"absensi">;
export type AbsensiInsert = TablesInsert<"absensi">;
export type AbsensiUpdate = TablesUpdate<"absensi">;

export type TujuanPembelajaran = Tables<"tujuan_pembelajaran">;
export type TujuanPembelajaranInsert = TablesInsert<"tujuan_pembelajaran">;
export type TujuanPembelajaranUpdate = TablesUpdate<"tujuan_pembelajaran">;

export type AsesmenKolom = Tables<"asesmen_kolom">;
export type AsesmenKolomInsert = TablesInsert<"asesmen_kolom">;
export type AsesmenKolomUpdate = TablesUpdate<"asesmen_kolom">;

export type NilaiSiswa = Tables<"nilai_siswa">;
export type NilaiSiswaInsert = TablesInsert<"nilai_siswa">;
export type NilaiSiswaUpdate = TablesUpdate<"nilai_siswa">;

export type CapaianPembelajaran = Tables<"capaian_pembelajaran">;
export type CapaianPembelajaranInsert = TablesInsert<"capaian_pembelajaran">;
export type CapaianPembelajaranUpdate = TablesUpdate<"capaian_pembelajaran">;

export interface BobotNilaiMapel {
  kehadiran: number;
  formatif: number;
  sumatif: number;
}

export const DEFAULT_BOBOT_NILAI_MAPEL: BobotNilaiMapel = {
  kehadiran: 40,
  formatif: 30,
  sumatif: 30,
};


export type PushSubscription = Tables<"push_subscriptions">;
export type PushSubscriptionInsert = TablesInsert<"push_subscriptions">;
export type PushSubscriptionUpdate = TablesUpdate<"push_subscriptions">;

// Feature Additions (Milestone 9)
export type ChatMessage = Tables<"chat_messages">;
export type ChatMessageInsert = TablesInsert<"chat_messages">;
export type ChatMessageUpdate = TablesUpdate<"chat_messages">;

export type PengumumanDibaca = Tables<"pengumuman_dibaca">;
export type PengumumanDibacaInsert = TablesInsert<"pengumuman_dibaca">;
export type PengumumanDibacaUpdate = TablesUpdate<"pengumuman_dibaca">;

// Feature Additions (Milestone 10)
export interface SyaratPerangkatPembelajaran {
  id: string;
  sekolah_id: string;
  nama_mapel: string;
  kode_dokumen: string;
  nama_dokumen: string;
  format_dokumen: string;
  deskripsi?: string | null;
  wajib: boolean;
  urutan: number;
  created_at: string;
  updated_at?: string | null;
}
export type SyaratPerangkatPembelajaranRow = Tables<"syarat_perangkat_pembelajaran">;
export type SyaratPerangkatPembelajaranInsert = TablesInsert<"syarat_perangkat_pembelajaran">;
export type SyaratPerangkatPembelajaranUpdate = TablesUpdate<"syarat_perangkat_pembelajaran">;

// Concurrency Lock (Milestone 3)
export type PiketFormLock = Tables<"piket_form_lock">;
export type PiketFormLockInsert = TablesInsert<"piket_form_lock">;
export type PiketFormLockUpdate = TablesUpdate<"piket_form_lock">;

// Useful Enum / Literal Types for Components
export type HariPiket = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu";
export type TipePetugasPiket = "Guru" | "Siswa";
export type SasaranPengumuman = "Semua" | "Guru" | "Wali Kelas" | "Orang Tua" | string;
export type ModePengumuman = "Satu Arah" | "Dua Arah";
export type StatusVerifikasi = "Menunggu" | "Disetujui" | "Ditolak" | string;
export type JenisDokumenKurikulum =
  | "Analisis Capaian Pembelajaran (CP)"
  | "Alur Tujuan Pembelajaran (ATP)"
  | "Rencana Pekan Efektif (RPE)"
  | "Program Tahunan (Prota)"
  | "Program Semester (Promes)"
  | "Rencana Pembelajaran Mendalam / Modul Ajar (RPM)"
  | string;
export type RoleUser = "Superadmin" | "Admin" | "Guru" | "dinas_pendidikan" | "Dinas Pendidikan" | "tata_usaha" | "Tata Usaha" | "bk" | "guru_bk" | "Guru BK" | "BK";
export type StatusSekolah = "aktif" | "nonaktif";
export type StatusKehadiranSiswa = "Hadir" | "Izin" | "Sakit" | "Alpa" | "Bolos";
export type KategoriAsesmen = "Diagnostik" | "Formatif" | "Sumatif";
export type ModePresensiSiswa = "qr" | "manual";
