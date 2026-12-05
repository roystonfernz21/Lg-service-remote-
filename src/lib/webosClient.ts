import { LgRemoteKey } from './lgCodes';

export type WebOsConnectionStatus = 'disconnected' | 'connecting' | 'pairing' | 'connected' | 'error';

export interface WebOsState {
  status: WebOsConnectionStatus;
  ip: string;
  clientKey: string;
  message: string;
}

const STORAGE_IP_KEY = 'lg_service_remote_tv_ip';
const STORAGE_CLIENT_KEY = 'lg_service_remote_client_key';

const REGISTER_PERMISSIONS = [
  'LAUNCH',
  'LAUNCH_WEBAPP',
  'CONTROL_POWER',
  'CONTROL_AUDIO',
  'CONTROL_INPUT_TV',
  'CONTROL_INPUT_MEDIA_PLAYBACK',
  'CONTROL_INPUT_JOYSTICK',
  'CONTROL_MOUSE_AND_KEYBOARD',
  'READ_INSTALLED_APPS',
  'READ_CURRENT_CHANNEL',
  'READ_RUNNING_APPS',
  'WRITE_NOTIFICATION_TOAST',
];

export function loadSavedWebOsConfig(): { ip: string; clientKey: string } {
  try {
    return {
      ip: localStorage.getItem(STORAGE_IP_KEY) || '',
      clientKey: localStorage.getItem(STORAGE_CLIENT_KEY) || '',
    };
  } catch {
    return { ip: '', clientKey: '' };
  }
}

export function saveWebOsConfig(ip: string, clientKey?: string): void {
  try {
    localStorage.setItem(STORAGE_IP_KEY, ip);
    if (clientKey !== undefined) {
      localStorage.setItem(STORAGE_CLIENT_KEY, clientKey);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Lightweight LG WebOS SSAP WebSocket Client.
 * Attempts direct LAN connection to ws://<ip>:3000 (or wss://<ip>:3001 on HTTPS origins).
 */
export class LgWebOsClient {
  private ws: WebSocket | null = null;
  private pointerWs: WebSocket | null = null;
  private reqId = 1;
  private ip = '';
  private clientKey = '';
  private onStateChange: (state: WebOsState) => void;

  constructor(onStateChange: (state: WebOsState) => void) {
    this.onStateChange = onStateChange;
  }

  private emit(status: WebOsConnectionStatus, message: string): void {
    this.onStateChange({
      status,
      ip: this.ip,
      clientKey: this.clientKey,
      message,
    });
  }

  public connect(ip: string, savedKey?: string): void {
    this.disconnect(false);
    const cleaned = ip.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!cleaned) {
      this.emit('error', 'Enter your LG TV local IP address (e.g. 192.168.1.42).');
      return;
    }

    this.ip = cleaned;
    this.clientKey = savedKey || loadSavedWebOsConfig().clientKey || '';
    saveWebOsConfig(cleaned);

    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const url = isHttps ? `wss://${cleaned}:3001` : `ws://${cleaned}:3000`;

    this.emit('connecting', `Connecting to ${url}…`);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      const timeout = window.setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING) {
          ws.close();
          this.emit(
            'error',
            isHttps
              ? `Could not reach ${url}. Browsers block self-signed LAN wss:// certificates unless you accept https://${cleaned}:3001 in a tab first, or use Audio-IR / Flipper .ir.`
              : `Connection timed out reaching ${url}. Verify LG Connect Apps is enabled on your TV.`,
          );
        }
      }, 4500);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        this.emit('pairing', 'Accept the pairing prompt on your LG TV screen…');
        const handshake = {
          id: `reg_${this.reqId++}`,
          type: 'register',
          payload: {
            forcePairing: false,
            pairingType: 'PROMPT',
            'client-key': this.clientKey || undefined,
            manifest: {
              manifestVersion: 1,
              appVersion: '1.0',
              signed: {
                created: '20260101',
                appId: 'com.lgservice.remote',
                vendorId: 'com.lgservice',
                localizedAppNames: { '': 'LG Service Remote' },
                permissions: REGISTER_PERMISSIONS,
                serial: '20260101',
              },
              permissions: REGISTER_PERMISSIONS,
            },
          },
        };
        ws.send(JSON.stringify(handshake));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'registered' && msg.payload?.['client-key']) {
            this.clientKey = msg.payload['client-key'];
            saveWebOsConfig(this.ip, this.clientKey);
            this.emit('connected', `Paired with LG TV at ${this.ip}`);
            this.requestPointerSocket();
          } else if (msg.payload?.socketPath) {
            this.openPointerSocket(msg.payload.socketPath);
          } else if (msg.type === 'error') {
            this.emit('error', msg.error || 'TV rejected command.');
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        this.emit(
          'error',
          isHttps
            ? `LAN WebSocket blocked by HTTPS security or unreachable TV (${url}). Use Audio-IR 38kHz or export Flipper .ir / Pronto Hex for guaranteed hardware IR.`
            : `Unable to reach ${url}. Confirm the TV is powered on and on the same Wi-Fi network.`,
        );
      };

      ws.onclose = () => {
        window.clearTimeout(timeout);
        if (this.ws === ws) {
          this.ws = null;
        }
      };
    } catch {
      this.emit(
        'error',
        'Browser security blocked direct LAN socket. Use Audio-IR 38kHz mode or export Pronto / Flipper .ir codes.',
      );
    }
  }

  private requestPointerSocket(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        id: `ptr_${this.reqId++}`,
        type: 'request',
        uri: 'ssap://com.webos.service.networkinput/getPointerInputSocket',
      }),
    );
  }

  private openPointerSocket(socketPath: string): void {
    try {
      this.pointerWs = new WebSocket(socketPath);
    } catch {
      this.pointerWs = null;
    }
  }

  public sendKey(key: LgRemoteKey): { sent: boolean; detail: string } {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return { sent: false, detail: 'Not connected to WebOS TV' };
    }

    // Special factory service menu endpoints on WebOS
    if (key.id === 'IN_START' || key.id === 'EZ_ADJUST') {
      const target = key.id === 'IN_START' ? 'inStart' : 'ezAdjust';
      this.ws.send(
        JSON.stringify({
          id: `svc_${this.reqId++}`,
          type: 'request',
          uri: 'ssap://system.launcher/launch',
          payload: {
            id: 'com.webos.app.factorywin',
            params: { id: target, irKey: key.id === 'IN_START' ? 'inStart' : 'ezAdjust' },
          },
        }),
      );
      return { sent: true, detail: `SSAP factorywin → ${target}` };
    }

    if (key.id === 'POWER' || key.id === 'POWER_OFF') {
      this.ws.send(
        JSON.stringify({
          id: `pwr_${this.reqId++}`,
          type: 'request',
          uri: 'ssap://system/turnOff',
        }),
      );
      return { sent: true, detail: 'SSAP system/turnOff' };
    }

    if (key.id === 'VOL_UP' || key.id === 'VOL_DOWN') {
      this.ws.send(
        JSON.stringify({
          id: `vol_${this.reqId++}`,
          type: 'request',
          uri: key.id === 'VOL_UP' ? 'ssap://audio/volumeUp' : 'ssap://audio/volumeDown',
        }),
      );
      return { sent: true, detail: `SSAP audio/${key.id === 'VOL_UP' ? 'volumeUp' : 'volumeDown'}` };
    }

    if (key.id === 'MUTE') {
      this.ws.send(
        JSON.stringify({
          id: `mut_${this.reqId++}`,
          type: 'request',
          uri: 'ssap://audio/setMute',
          payload: { mute: true },
        }),
      );
      return { sent: true, detail: 'SSAP audio/setMute' };
    }

    if (this.pointerWs && this.pointerWs.readyState === WebSocket.OPEN && key.webosButton) {
      this.pointerWs.send(`type:button\nname:${key.webosButton}\n\n`);
      return { sent: true, detail: `Pointer button → ${key.webosButton}` };
    }

    return {
      sent: false,
      detail: `${key.label} requires IR hardware (NEC ${key.command.toString(16).toUpperCase()})`,
    };
  }

  public disconnect(notify = true): void {
    if (this.pointerWs) {
      this.pointerWs.close();
      this.pointerWs = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (notify) {
      this.emit('disconnected', 'Disconnected from TV.');
    }
  }
}
