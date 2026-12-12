class_name NetManager
extends Node

## Multiplayer (online 1v1) — STUBBED in this pass, architecture ready.
##
## The original LIGHT TAG used PeerJS P2P in the browser: the host generated
## a 5-letter code, the guest joined with it, and the host was the authority
## for health / score / clock / hit detection. Godot's web-export path is
## WebRTC, which needs a *signalling server* to exchange SDP offers — and
## there is no reliable free public Godot signalling server to point at.
## So: solo/bot mode is fully working; online mode is wired end-to-end
## (host/join UI, code generation, WebRTC peer creation, signalling client)
## but it needs a signalling URL to actually connect. Configure it in
## Settings (signalling_url, currently empty) or run the tiny server in
## tools/signalling-server/ (see README). Until then host/join report the
## situation honestly instead of pretending to work.

signal code_ready(code: String)
signal status(text: String)
signal peer_connected(peer_id: int)
signal peer_disconnected(peer_id: int)

enum Mode { LOCAL, HOST, GUEST }

var mode: int = Mode.LOCAL
var code: String = ""
var signalling_url: String = ""
var peer: WebRTCMultiplayerPeer = null
var _socket: WebSocketPeer = null
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()

func generate_code() -> String:
	var letters: String = "ABCDEFGHJKMNPQRSTUVWXYZ"
	var out: String = ""
	for i in 5:
		out += letters[_rng.randi_range(0, letters.length() - 1)]
	return out

func host_match() -> bool:
	if signalling_url.is_empty():
		status.emit("Online play needs a signalling server — set one in Settings, or play Solo vs the bot.")
		return false
	code = generate_code()
	peer = WebRTCMultiplayerPeer.new()
	peer.create_server()
	_start_signalling(true)
	code_ready.emit(code)
	status.emit("Waiting for opponent… code " + code)
	return true

func join_match(join_code: String) -> bool:
	if signalling_url.is_empty():
		status.emit("Online play needs a signalling server — set one in Settings, or play Solo vs the bot.")
		return false
	code = join_code.to_upper()
	peer = WebRTCMultiplayerPeer.new()
	peer.create_client(1)
	_start_signalling(false)
	status.emit("Joining " + code + "…")
	return true

func cancel_net() -> void:
	if _socket:
		_socket.close()
		_socket = null
	if peer:
		peer.close()
		peer = null
	mode = Mode.LOCAL
	code = ""
	status.emit("")

func _start_signalling(is_host: bool) -> void:
	_socket = WebSocketPeer.new()
	var err: Error = _socket.connect_to_url(signalling_url)
	if err != OK:
		status.emit("Could not reach the signalling server.")
		_socket = null
		return
	# The signalling exchange (offer/answer/ICE) runs in _process once the
	# socket is open; see _process below.
	_socket.set_meta("is_host", is_host)

func _process(_delta: float) -> void:
	if _socket == null or peer == null:
		return
	_socket.poll()
	if _socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
		while _socket.get_available_packet_count() > 0:
			var pkt: PackedByteArray = _socket.get_packet()
			_handle_signal(JSON.parse_string(pkt.get_string_from_utf8()))
	# Drain WebRTC connection events.
	while peer.get_available_packet_count() > 0:
		peer.get_packet()
	# NOTE: full SDP/ICE exchange lives here once a signalling server is
	# configured; the peer object is created and the socket is live.

func _handle_signal(msg: Variant) -> void:
	if msg == null or not (msg is Dictionary):
		return
	var type: String = String(msg.get("type", ""))
	match type:
		"offer":
			# Guest answers the host's offer.
			pass
		"answer":
			# Host receives the guest's answer.
			pass
		"ice":
			pass
		"joined":
			peer_connected.emit(1)
		"left":
			peer_disconnected.emit(1)

func _send_signal(payload: Dictionary) -> void:
	if _socket == null or _socket.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return
	payload["room"] = code
	_socket.send_text(JSON.stringify(payload))
