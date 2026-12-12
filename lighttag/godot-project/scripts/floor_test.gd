extends Node
var main: Node = null
func _ready() -> void:
    var ms: PackedScene = load("res://scenes/main.tscn")
    main = ms.instantiate()
    add_child(main)
    await get_tree().process_frame
    await get_tree().physics_frame
    main.start_solo(1)
    var spots: Array = [
        ["north corridor", Vector3(0, 0.5, -10.5)],
        ["south transition", Vector3(2, 0.5, 10.0)],
        ["hall center", Vector3(0, 0.5, 0)],
        ["ops room", Vector3(0, 0.5, -18.0)],
        ["lobby", Vector3(0, 0.5, 19.0)],
        ["storage", Vector3(18, 0.5, 0)],
        ["ready room floor", Vector3(-18, 0.5, 6.0)],
        ["mezzanine", Vector3(-18.1, 3.5, -6.45)],
        ["stairs mid", Vector3(-20.5, 2.0, 2.7)],
    ]
    var fails: Array[String] = []
    for entry in spots:
        var label: String = entry[0]
        var pos: Vector3 = entry[1]
        main.player.global_position = pos
        main.player.velocity = Vector3.ZERO
        for i in 90:
            await get_tree().physics_frame
        var y: float = main.player.global_position.y
        var expected: float = 3.0 if label == "mezzanine" else (1.5 if label == "stairs mid" else 0.0)
        var ok: bool = absf(y - expected) < 0.4
        print("[floor] %-18s y=%.2f expected~%.1f %s" % [label, y, expected, "PASS" if ok else "FAIL"])
        if not ok:
            fails.append(label)
    if fails.is_empty():
        print("[floor] ALL FLOOR CHECKS PASSED")
        get_tree().quit(0)
    else:
        print("[floor] FAILURES: " + ", ".join(fails))
        get_tree().quit(1)
