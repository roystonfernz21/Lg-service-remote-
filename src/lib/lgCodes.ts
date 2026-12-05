export type KeyCategory =
  | 'power'
  | 'service'
  | 'danger'
  | 'navigation'
  | 'numeric'
  | 'media'
  | 'color'
  | 'input';

export interface LgRemoteKey {
  id: string;
  label: string;
  shortLabel?: string;
  /** Standard LG NEC 8-bit command byte (address is always 0x04) */
  command: number;
  category: KeyCategory;
  description: string;
  /** Optional WebOS SSAP button name or launcher target */
  webosButton?: string;
  /** Optional color accent for teletext color keys */
  colorTone?: 'red' | 'green' | 'yellow' | 'blue';
  /** Destructive warning (e.g. IN-STOP factory wipe) */
  dangerous?: boolean;
  /** Keyboard shortcut hint */
  shortcut?: string;
}

export const LG_NEC_ADDRESS = 0x04;

export const LG_KEYS: Record<string, LgRemoteKey> = {
  // Power & Top Bar
  POWER: {
    id: 'POWER',
    label: 'Power',
    shortLabel: 'POWER',
    command: 0x08,
    category: 'power',
    description: 'Toggle TV power standby state.',
    webosButton: 'POWER',
    shortcut: 'P',
  },
  P_ONLY: {
    id: 'P_ONLY',
    label: 'Power Only',
    shortLabel: 'P-ONLY',
    command: 0xfe,
    category: 'danger',
    description: 'Factory burn-in / power-only diagnostic mode. Press EXIT or IN-STOP to leave.',
    dangerous: true,
  },
  INPUT: {
    id: 'INPUT',
    label: 'Input',
    shortLabel: 'INPUT',
    command: 0x0b,
    category: 'input',
    description: 'Open input source selector.',
    webosButton: 'INPUT',
  },
  INFO: {
    id: 'INFO',
    label: 'Info',
    shortLabel: 'INFO',
    command: 0xaa,
    category: 'navigation',
    description: 'Display active signal resolution, HDR metadata, and audio format.',
    webosButton: 'INFO',
    shortcut: 'I',
  },

  // Primary Factory Service Keys
  IN_START: {
    id: 'IN_START',
    label: 'IN-START',
    shortLabel: 'IN-START',
    command: 0xfb,
    category: 'service',
    description: 'Opens the LG Factory Service Menu (OLED hours / UTT, TPC/GSR, panel info). Default PIN: 0413.',
  },
  EZ_ADJUST: {
    id: 'EZ_ADJUST',
    label: 'EZ-ADJUST',
    shortLabel: 'ADJ',
    command: 0xff,
    category: 'service',
    description: 'Opens the Adjustment & Calibration Menu (White Balance, Tool Options, Area Code). Default PIN: 0413.',
  },
  IN_STOP: {
    id: 'IN_STOP',
    label: 'IN-STOP',
    shortLabel: 'IN-STOP',
    command: 0xfa,
    category: 'danger',
    description: 'Factory reset and clears Usage Time Total (UTT). Protected by safety lock to prevent accidental wipe.',
    dangerous: true,
  },
  EZ_MUTE: {
    id: 'EZ_MUTE',
    label: 'Q.Menu',
    shortLabel: 'Q.MENU',
    command: 0x45,
    category: 'service',
    description: 'Opens Quick Settings / Service overlay shortcuts.',
    webosButton: 'QMENU',
  },

  // Mode & Picture Controls
  PSM: {
    id: 'PSM',
    label: 'Picture Mode',
    shortLabel: 'P.MODE',
    command: 0x4d,
    category: 'media',
    description: 'Cycle picture preset modes (PSM).',
  },
  SSM: {
    id: 'SSM',
    label: 'Sound Mode',
    shortLabel: 'S.MODE',
    command: 0x52,
    category: 'media',
    description: 'Cycle audio output presets (SSM).',
  },
  ARC: {
    id: 'ARC',
    label: 'Aspect Ratio',
    shortLabel: 'RATIO',
    command: 0x79,
    category: 'media',
    description: 'Cycle screen aspect ratio and scan mode (ARC).',
    webosButton: 'ASPECT_RATIO',
  },
  EYE: {
    id: 'EYE',
    label: 'Energy Saving',
    shortLabel: 'ENERGY',
    command: 0x95,
    category: 'media',
    description: 'Cycle OLED / LCD energy saving backlight levels.',
  },

  // Navigation Cluster
  MENU: {
    id: 'MENU',
    label: 'Settings',
    shortLabel: 'MENU',
    command: 0x43,
    category: 'navigation',
    description: 'Open main TV settings menu.',
    webosButton: 'MENU',
  },
  EXIT: {
    id: 'EXIT',
    label: 'Exit',
    shortLabel: 'EXIT',
    command: 0x5b,
    category: 'navigation',
    description: 'Close active OSD or exit service menu safely.',
    webosButton: 'EXIT',
    shortcut: 'Escape',
  },
  UP: {
    id: 'UP',
    label: 'Up',
    shortLabel: 'UP',
    command: 0x40,
    category: 'navigation',
    description: 'Navigate cursor up.',
    webosButton: 'UP',
    shortcut: 'ArrowUp',
  },
  DOWN: {
    id: 'DOWN',
    label: 'Down',
    shortLabel: 'DOWN',
    command: 0x41,
    category: 'navigation',
    description: 'Navigate cursor down.',
    webosButton: 'DOWN',
    shortcut: 'ArrowDown',
  },
  LEFT: {
    id: 'LEFT',
    label: 'Left',
    shortLabel: 'LEFT',
    command: 0x07,
    category: 'navigation',
    description: 'Navigate cursor left or decrease parameter.',
    webosButton: 'LEFT',
    shortcut: 'ArrowLeft',
  },
  RIGHT: {
    id: 'RIGHT',
    label: 'Right',
    shortLabel: 'RIGHT',
    command: 0x06,
    category: 'navigation',
    description: 'Navigate cursor right or increase parameter.',
    webosButton: 'RIGHT',
    shortcut: 'ArrowRight',
  },
  OK: {
    id: 'OK',
    label: 'OK / Enter',
    shortLabel: 'OK',
    command: 0x44,
    category: 'navigation',
    description: 'Confirm highlighted option.',
    webosButton: 'ENTER',
    shortcut: 'Enter',
  },
  BACK: {
    id: 'BACK',
    label: 'Back',
    shortLabel: 'BACK',
    command: 0x28,
    category: 'navigation',
    description: 'Return to previous menu level.',
    webosButton: 'BACK',
    shortcut: 'Backspace',
  },
  HOME: {
    id: 'HOME',
    label: 'Home',
    shortLabel: 'HOME',
    command: 0x7c,
    category: 'navigation',
    description: 'Open WebOS Home launcher.',
    webosButton: 'HOME',
  },

  // Volume, Mute & Channel Rockers
  VOL_UP: {
    id: 'VOL_UP',
    label: 'Volume Up',
    shortLabel: 'VOL +',
    command: 0x02,
    category: 'media',
    description: 'Increase audio volume.',
    webosButton: 'VOLUMEUP',
    shortcut: '+',
  },
  VOL_DOWN: {
    id: 'VOL_DOWN',
    label: 'Volume Down',
    shortLabel: 'VOL −',
    command: 0x03,
    category: 'media',
    description: 'Decrease audio volume.',
    webosButton: 'VOLUMEDOWN',
    shortcut: '-',
  },
  MUTE: {
    id: 'MUTE',
    label: 'Mute',
    shortLabel: 'MUTE',
    command: 0x09,
    category: 'media',
    description: 'Mute or unmute speaker output.',
    webosButton: 'MUTE',
    shortcut: 'M',
  },
  CH_UP: {
    id: 'CH_UP',
    label: 'Channel / Page Up',
    shortLabel: 'CH +',
    command: 0x00,
    category: 'media',
    description: 'Next channel or page up in service tables.',
    webosButton: 'CHANNELUP',
  },
  CH_DOWN: {
    id: 'CH_DOWN',
    label: 'Channel / Page Down',
    shortLabel: 'CH −',
    command: 0x01,
    category: 'media',
    description: 'Previous channel or page down in service tables.',
    webosButton: 'CHANNELDOWN',
  },
  LIST: {
    id: 'LIST',
    label: 'List',
    shortLabel: 'LIST',
    command: 0x53,
    category: 'media',
    description: 'Show channel list.',
    webosButton: 'LIST',
  },
  Q_VIEW: {
    id: 'Q_VIEW',
    label: 'Q.View',
    shortLabel: 'Q.VIEW',
    command: 0x1a,
    category: 'media',
    description: 'Switch back to previous channel.',
  },

  // Numeric Keypad (0–9)
  NUM_1: {
    id: 'NUM_1',
    label: 'Digit 1',
    shortLabel: '1',
    command: 0x11,
    category: 'numeric',
    description: 'Numeric digit 1.',
    webosButton: '1',
    shortcut: '1',
  },
  NUM_2: {
    id: 'NUM_2',
    label: 'Digit 2',
    shortLabel: '2',
    command: 0x12,
    category: 'numeric',
    description: 'Numeric digit 2.',
    webosButton: '2',
    shortcut: '2',
  },
  NUM_3: {
    id: 'NUM_3',
    label: 'Digit 3',
    shortLabel: '3',
    command: 0x13,
    category: 'numeric',
    description: 'Numeric digit 3.',
    webosButton: '3',
    shortcut: '3',
  },
  NUM_4: {
    id: 'NUM_4',
    label: 'Digit 4',
    shortLabel: '4',
    command: 0x14,
    category: 'numeric',
    description: 'Numeric digit 4.',
    webosButton: '4',
    shortcut: '4',
  },
  NUM_5: {
    id: 'NUM_5',
    label: 'Digit 5',
    shortLabel: '5',
    command: 0x15,
    category: 'numeric',
    description: 'Numeric digit 5.',
    webosButton: '5',
    shortcut: '5',
  },
  NUM_6: {
    id: 'NUM_6',
    label: 'Digit 6',
    shortLabel: '6',
    command: 0x16,
    category: 'numeric',
    description: 'Numeric digit 6.',
    webosButton: '6',
    shortcut: '6',
  },
  NUM_7: {
    id: 'NUM_7',
    label: 'Digit 7',
    shortLabel: '7',
    command: 0x17,
    category: 'numeric',
    description: 'Numeric digit 7.',
    webosButton: '7',
    shortcut: '7',
  },
  NUM_8: {
    id: 'NUM_8',
    label: 'Digit 8',
    shortLabel: '8',
    command: 0x18,
    category: 'numeric',
    description: 'Numeric digit 8.',
    webosButton: '8',
    shortcut: '8',
  },
  NUM_9: {
    id: 'NUM_9',
    label: 'Digit 9',
    shortLabel: '9',
    command: 0x19,
    category: 'numeric',
    description: 'Numeric digit 9.',
    webosButton: '9',
    shortcut: '9',
  },
  NUM_0: {
    id: 'NUM_0',
    label: 'Digit 0',
    shortLabel: '0',
    command: 0x10,
    category: 'numeric',
    description: 'Numeric digit 0.',
    webosButton: '0',
    shortcut: '0',
  },

  // Color Keys
  RED: {
    id: 'RED',
    label: 'Red',
    shortLabel: 'RED',
    command: 0x72,
    category: 'color',
    colorTone: 'red',
    description: 'Red teletext / context function key.',
    webosButton: 'RED',
  },
  GREEN: {
    id: 'GREEN',
    label: 'Green',
    shortLabel: 'GREEN',
    command: 0x71,
    category: 'color',
    colorTone: 'green',
    description: 'Green teletext / press 7× on LG OLED for VRR Info overlay.',
    webosButton: 'GREEN',
  },
  YELLOW: {
    id: 'YELLOW',
    label: 'Yellow',
    shortLabel: 'YELLOW',
    command: 0x63,
    category: 'color',
    colorTone: 'yellow',
    description: 'Yellow teletext / context function key.',
    webosButton: 'YELLOW',
  },
  BLUE: {
    id: 'BLUE',
    label: 'Blue',
    shortLabel: 'BLUE',
    command: 0x61,
    category: 'color',
    colorTone: 'blue',
    description: 'Blue teletext / context function key.',
    webosButton: 'BLUE',
  },

  // Extended / Page 2 Service & Discrete Input Keys
  POWER_ON: {
    id: 'POWER_ON',
    label: 'Discrete Power On',
    shortLabel: 'PWR ON',
    command: 0xc4,
    category: 'power',
    description: 'Discrete IR Power On (does not turn TV off if already awake).',
  },
  POWER_OFF: {
    id: 'POWER_OFF',
    label: 'Discrete Power Off',
    shortLabel: 'PWR OFF',
    command: 0xc5,
    category: 'power',
    description: 'Discrete IR Power Off (puts TV directly into standby).',
  },
  HDMI_1: {
    id: 'HDMI_1',
    label: 'HDMI 1',
    shortLabel: 'HDMI 1',
    command: 0xce,
    category: 'input',
    description: 'Direct discrete switch to HDMI 1.',
  },
  HDMI_2: {
    id: 'HDMI_2',
    label: 'HDMI 2',
    shortLabel: 'HDMI 2',
    command: 0xcc,
    category: 'input',
    description: 'Direct discrete switch to HDMI 2 (eARC on most OLED models).',
  },
  HDMI_3: {
    id: 'HDMI_3',
    label: 'HDMI 3',
    shortLabel: 'HDMI 3',
    command: 0xe9,
    category: 'input',
    description: 'Direct discrete switch to HDMI 3.',
  },
  HDMI_4: {
    id: 'HDMI_4',
    label: 'HDMI 4',
    shortLabel: 'HDMI 4',
    command: 0xda,
    category: 'input',
    description: 'Direct discrete switch to HDMI 4.',
  },
  AV: {
    id: 'AV',
    label: 'AV Input',
    shortLabel: 'AV',
    command: 0x5a,
    category: 'input',
    description: 'Switch to composite AV input.',
  },
  COMPONENT: {
    id: 'COMPONENT',
    label: 'Component',
    shortLabel: 'COMP',
    command: 0xbf,
    category: 'input',
    description: 'Switch to YPbPr component input.',
  },
  USB: {
    id: 'USB',
    label: 'USB Media',
    shortLabel: 'USB',
    command: 0x76,
    category: 'input',
    description: 'Open USB storage / firmware update prompt.',
  },
  LIVE_TV: {
    id: 'LIVE_TV',
    label: 'TV / Radio',
    shortLabel: 'TV/RAD',
    command: 0x0f,
    category: 'input',
    description: 'Switch to internal RF tuner.',
  },
  PIP: {
    id: 'PIP',
    label: 'PIP / Multi-View',
    shortLabel: 'PIP',
    command: 0x60,
    category: 'service',
    description: 'Toggle Picture-in-Picture / Multi-View diagnostic mode.',
  },
  FREEZE: {
    id: 'FREEZE',
    label: 'Freeze Frame',
    shortLabel: 'FREEZE',
    command: 0x65,
    category: 'service',
    description: 'Freeze active video frame for uniformity inspection.',
  },
  TEXT: {
    id: 'TEXT',
    label: 'Text',
    shortLabel: 'TEXT',
    command: 0x20,
    category: 'media',
    description: 'Toggle Teletext service.',
  },
  T_OPT: {
    id: 'T_OPT',
    label: 'T.Opt',
    shortLabel: 'T.OPT',
    command: 0x21,
    category: 'media',
    description: 'Teletext options.',
  },
  SUBTITLE: {
    id: 'SUBTITLE',
    label: 'Subtitle',
    shortLabel: 'SUBT',
    command: 0x39,
    category: 'media',
    description: 'Toggle closed captions and subtitles.',
    webosButton: 'CC',
  },
  AD: {
    id: 'AD',
    label: 'Audio Desc',
    shortLabel: 'AD',
    command: 0x91,
    category: 'media',
    description: 'Toggle Audio Description track.',
  },
  FAV: {
    id: 'FAV',
    label: 'Favorites',
    shortLabel: 'FAV',
    command: 0x1e,
    category: 'media',
    description: 'Open favorite channels list.',
  },
  SLEEP: {
    id: 'SLEEP',
    label: 'Sleep Timer',
    shortLabel: 'SLEEP',
    command: 0x0e,
    category: 'media',
    description: 'Cycle auto-off sleep timer.',
  },
  MODE_3D: {
    id: 'MODE_3D',
    label: '3D Mode',
    shortLabel: '3D',
    command: 0xdc,
    category: 'service',
    description: 'Toggle 3D format options on legacy LG panels.',
  },
  PLAY: {
    id: 'PLAY',
    label: 'Play',
    shortLabel: 'PLAY',
    command: 0xb0,
    category: 'media',
    description: 'Start media playback.',
    webosButton: 'PLAY',
  },
  PAUSE: {
    id: 'PAUSE',
    label: 'Pause',
    shortLabel: 'PAUSE',
    command: 0xba,
    category: 'media',
    description: 'Pause media playback.',
    webosButton: 'PAUSE',
  },
  STOP: {
    id: 'STOP',
    label: 'Stop',
    shortLabel: 'STOP',
    command: 0xb1,
    category: 'media',
    description: 'Stop media playback.',
    webosButton: 'STOP',
  },
};

export const ALL_LG_KEYS: LgRemoteKey[] = Object.values(LG_KEYS);

/** Reverse 8 bits (LSB <-> MSB) for standard 32-bit NEC hex representation */
export function reverseByte(b: number): number {
  let out = 0;
  for (let i = 0; i < 8; i++) {
    out = (out << 1) | ((b >> i) & 1);
  }
  return out & 0xff;
}

export function hex2(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

export function hex4(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export interface NecFrameInfo {
  addressByte: string;
  commandByte: string;
  lgRawFrame: string;
  nec32Msb: string;
  bitsLsb: number[];
  timingsUs: number[];
  prontoHex: string;
  esphomeSnippet: string;
  arduinoSnippet: string;
}

/**
 * Generates mathematically accurate NEC 38 kHz protocol representations
 * for any LG command byte (address 0x04, ~address 0xFB, cmd, ~cmd).
 */
export function encodeLgNecFrame(command: number, address: number = LG_NEC_ADDRESS): NecFrameInfo {
  const addr = address & 0xff;
  const addrInv = (~addr) & 0xff;
  const cmd = command & 0xff;
  const cmdInv = (~cmd) & 0xff;

  const bytes = [addr, addrInv, cmd, cmdInv];
  const bitsLsb: number[] = [];
  for (const byte of bytes) {
    for (let bit = 0; bit < 8; bit++) {
      bitsLsb.push((byte >> bit) & 1);
    }
  }

  // Standard 32-bit MSB hex used by Arduino IRremote, LIRC, Broadlink docs
  const nec32Msb =
    '0x' +
    hex2(reverseByte(addr)) +
    hex2(reverseByte(addrInv)) +
    hex2(reverseByte(cmd)) +
    hex2(reverseByte(cmdInv));

  // LG Service Manual 4-byte format (e.g. 04 FB FB 04 for IN-START)
  const lgRawFrame = `${hex2(addr)} ${hex2(addrInv)} ${hex2(cmd)} ${hex2(cmdInv)}`;

  // Exact NEC microsecond timings [mark, space, mark, space, ...]
  // Leader: 9000us mark, 4500us space
  // Bit 0: 562.5us mark, 562.5us space
  // Bit 1: 562.5us mark, 1687.5us space
  // Stop bit: 562.5us mark, trailing space ~40500us to fill 108ms frame
  const timingsUs: number[] = [9000, 4500];
  let totalUs = 13500;
  for (const bit of bitsLsb) {
    timingsUs.push(563);
    const space = bit === 1 ? 1688 : 563;
    timingsUs.push(space);
    totalUs += 563 + space;
  }
  timingsUs.push(563);
  totalUs += 563;
  const trailingSpace = Math.max(20000, 108000 - totalUs);
  timingsUs.push(trailingSpace);

  // Philips Pronto Hex at 38.0 kHz (period = 26.3158 us => carrier word 0x006D)
  const carrierPeriodUs = 1_000_000 / 38_000;
  const toProntoCycles = (us: number) => hex4(Math.round(us / carrierPeriodUs));

  const prontoWords: string[] = [
    '0000',
    '006D', // 38 kHz
    '0022', // 34 burst pairs in once sequence (leader + 32 bits + stop)
    '0002', // 2 burst pairs in repeat sequence
  ];
  for (let i = 0; i < timingsUs.length; i++) {
    prontoWords.push(toProntoCycles(timingsUs[i]));
  }
  // Standard NEC repeat frame: 9000us mark, 2250us space, 563us mark, ~96187us space
  prontoWords.push(
    toProntoCycles(9000),
    toProntoCycles(2250),
    toProntoCycles(563),
    toProntoCycles(96187),
  );

  const prontoHex = prontoWords.join(' ');

  const esphomeSnippet = `remote_transmitter.transmit_nec:\n  address: 0xFB04\n  command: 0x${hex2(cmdInv)}${hex2(cmd)}`;
  const arduinoSnippet = `IrSender.sendNEC(0x${hex2(addr)}, 0x${hex2(cmd)}, 0); // MSB: ${nec32Msb}`;

  return {
    addressByte: `0x${hex2(addr)}`,
    commandByte: `0x${hex2(cmd)}`,
    lgRawFrame,
    nec32Msb,
    bitsLsb,
    timingsUs,
    prontoHex,
    esphomeSnippet,
    arduinoSnippet,
  };
}

/**
 * Generates a ready-to-use Flipper Zero .ir file containing the full LG MKJ39170828 Service Remote.
 */
export function buildFlipperIrFile(): string {
  const lines: string[] = [
    'Filetype: IR signals file',
    'Version: 1',
    '# LG Service Remote MKJ39170828',
    '# Address: 0x04 (NEC Standard)',
    '# Default Service Menu PIN: 0413',
  ];

  for (const key of ALL_LG_KEYS) {
    lines.push('#');
    lines.push(`name: ${key.id}`);
    lines.push('type: parsed');
    lines.push('protocol: NEC');
    lines.push(`address: ${hex2(LG_NEC_ADDRESS)} 00 00 00`);
    lines.push(`command: ${hex2(key.command)} 00 00 00`);
  }

  return lines.join('\n') + '\n';
}

export interface ServiceMacro {
  id: string;
  name: string;
  subtitle: string;
  keys: string[];
  delayMs: number;
}

export const SERVICE_MACROS: ServiceMacro[] = [
  {
    id: 'pin-0413',
    name: 'Send PIN 0413',
    subtitle: 'Standard WebOS / LG service menu passcode',
    keys: ['NUM_0', 'NUM_4', 'NUM_1', 'NUM_3'],
    delayMs: 210,
  },
  {
    id: 'instart-0413',
    name: 'IN-START + 0413',
    subtitle: 'Open factory info menu and auto-enter PIN',
    keys: ['IN_START', 'NUM_0', 'NUM_4', 'NUM_1', 'NUM_3'],
    delayMs: 360,
  },
  {
    id: 'ezadjust-0413',
    name: 'EZ-ADJUST + 0413',
    subtitle: 'Open calibration / tool menu and auto-enter PIN',
    keys: ['EZ_ADJUST', 'NUM_0', 'NUM_4', 'NUM_1', 'NUM_3'],
    delayMs: 360,
  },
  {
    id: 'pin-0000',
    name: 'Send PIN 0000',
    subtitle: 'Alternate passcode for older NetCast / 2014–2016 models',
    keys: ['NUM_0', 'NUM_0', 'NUM_0', 'NUM_0'],
    delayMs: 210,
  },
  {
    id: 'pin-8741',
    name: 'Send PIN 8741',
    subtitle: 'Alternate factory code for select regional firmware',
    keys: ['NUM_8', 'NUM_7', 'NUM_4', 'NUM_1'],
    delayMs: 210,
  },
  {
    id: 'vrr-info',
    name: 'VRR Info Overlay (7× Green)',
    subtitle: 'Opens real-time FPS, chroma, and VRR HUD on LG OLED',
    keys: ['GREEN', 'GREEN', 'GREEN', 'GREEN', 'GREEN', 'GREEN', 'GREEN'],
    delayMs: 140,
  },
];
