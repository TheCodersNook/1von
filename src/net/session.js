/* Friend matches: one host, one guest, PeerJS over WebRTC.
   The host keeps the score; each side is trusted with its own body. */

export const net = {
  peer: null,
  conn: null,
  role: null,
  code: '',
  connected: false,
  onEvent: null,
  lastState: null
};

const PREFIX = 'nps-v3-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeCode() {
  let out = '';
  for (let i = 0; i < 5; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

function emit(type, data) {
  if (net.onEvent) net.onEvent(type, data || {});
}

export function hostSession(onEvent) {
  closeNet();
  net.onEvent = onEvent;
  net.role = 'host';
  net.code = makeCode();
  if (typeof Peer === 'undefined') {
    emit('error', { message: 'PeerJS did not load. Check your connection.' });
    return null;
  }
  const peer = new Peer(PREFIX + net.code, { debug: 1 });
  net.peer = peer;

  peer.on('open', () => emit('code', { code: net.code }));
  peer.on('connection', (conn) => {
    if (net.conn) { conn.close(); return; }
    net.conn = conn;
    wireConn(conn);
  });
  peer.on('error', (err) => emit('error', { message: readable(err) }));
  peer.on('disconnected', () => {
    if (net.peer) { try { net.peer.reconnect(); } catch (e) { /* offline */ } }
  });
  return net.code;
}

export function joinSession(code, onEvent) {
  closeNet();
  net.onEvent = onEvent;
  net.role = 'guest';
  net.code = String(code || '').toUpperCase().trim();
  if (typeof Peer === 'undefined') {
    emit('error', { message: 'PeerJS did not load. Check your connection.' });
    return false;
  }
  const peer = new Peer({ debug: 1 });
  net.peer = peer;

  const timeout = setTimeout(() => {
    if (!net.connected) emit('error', { message: 'No host answered. Check the code.' });
  }, 14000);

  peer.on('open', () => {
    const conn = peer.connect(PREFIX + net.code, { reliable: true });
    net.conn = conn;
    wireConn(conn);
  });
  peer.on('error', (err) => {
    clearTimeout(timeout);
    emit('error', { message: readable(err) });
  });
  net.clearTimeout = () => clearTimeout(timeout);
  return true;
}

function wireConn(conn) {
  conn.on('open', () => {
    net.connected = true;
    emit('connected', { role: net.role, code: net.code });
  });
  conn.on('data', (raw) => {
    let msg = raw;
    if (typeof raw === 'string') {
      try { msg = JSON.parse(raw); } catch (e) { return; }
    }
    if (!msg || !msg.t) return;
    emit(msg.t, msg);
  });
  conn.on('close', () => {
    net.connected = false;
    emit('closed', {});
  });
  conn.on('error', () => emit('error', { message: 'Connection dropped.' }));
}

function readable(err) {
  if (!err) return 'Connection failed.';
  if (err.type === 'peer-unavailable') return 'No room with that code. Check it and try again.';
  if (err.type === 'unavailable-id') return 'That room code is taken. Host again.';
  if (err.type === 'network') return 'Network error. Check your connection.';
  return err.message || 'Connection failed.';
}

export function sendNet(msg) {
  if (net.conn && net.connected) {
    try { net.conn.send(msg); } catch (e) { /* ignore a closing socket */ }
  }
}

export function closeNet() {
  if (net.clearTimeout) { net.clearTimeout(); net.clearTimeout = null; }
  if (net.conn) { try { net.conn.close(); } catch (e) { /* ignore */ } }
  if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } }
  net.conn = null;
  net.peer = null;
  net.connected = false;
  net.role = null;
  net.code = '';
  net.lastState = null;
}
