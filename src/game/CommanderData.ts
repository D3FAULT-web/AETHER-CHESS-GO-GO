import { CommanderDef, CommanderId } from './types.ts';

export const COMMANDERS: Record<CommanderId, CommanderDef> = {
  athena: {
    id: 'athena',
    name: 'Athena',
    epithet: 'Dewi Kebijaksanaan & Strategi',
    realm: 'Olympus',
    passiveTitle: 'Perisai Aegis Tim',
    passiveDesc:
      'Semua unit sekutu memulai setiap ronde pertempuran dengan Shield +180 HP (meningkat di ronde lanjut).',
    activeTitle: 'Berkah Aegis Agung',
    activeDesc:
      'Aktifkan sebelum atau saat pertempuran: tambah Shield +240 & +18 DEF ke seluruh tim untuk ronde ini (CD: 2 Ronde).',
    cooldownRounds: 2,
    primaryColor: '#38bdf8',
    accentColor: '#fbbf24',
  },
  hermes: {
    id: 'hermes',
    name: 'Hermes',
    epithet: 'Dewa Niaga & Kecepatan',
    realm: 'Olympus',
    passiveTitle: 'Jejak Saudagar Olympus',
    passiveDesc:
      'Mendapat 1x Refresh Toko GRATIS setiap awal ronde dan batas Interest maksimal naik menjadi +6 Gold.',
    activeTitle: 'Koin Sayap Emas',
    activeDesc:
      'Aktifkan untuk langsung memperoleh +5 Gold dan 1x Refresh Toko gratis tambahan (CD: 3 Ronde).',
    cooldownRounds: 3,
    primaryColor: '#f59e0b',
    accentColor: '#fef08a',
  },
  ares: {
    id: 'ares',
    name: 'Ares',
    epithet: 'Dewa Perang Tak Terkalahkan',
    realm: 'Olympus',
    passiveTitle: 'Amarah Medan Perang',
    passiveDesc:
      'Seluruh Hero mendapat +12% ATK; saat HP Commander di bawah 60, bonus meningkat drastis menjadi +32% ATK.',
    activeTitle: 'Genderang Darah',
    activeDesc:
      'Aktifkan untuk memberi +30% Attack Speed & +15% Lifesteal ke seluruh tim di ronde ini (CD: 2 Ronde).',
    cooldownRounds: 2,
    primaryColor: '#ef4444',
    accentColor: '#fb923c',
  },
};

export const COMMANDER_LIST: CommanderDef[] = [
  COMMANDERS.athena,
  COMMANDERS.hermes,
  COMMANDERS.ares,
];
