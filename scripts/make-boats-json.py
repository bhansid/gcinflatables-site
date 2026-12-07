# Builds data/boats.json from the July 2026 GC spec sheet (RRP column only).
# Edit the rows below when Jason sends a new sheet, then run:
#   python3 scripts/make-boats-json.py
import json, pathlib

# code, size, variant, rrp, length_m, width_m, weight_kg, people, max_load_kg, max_hp, shaft, in_stock
CADET = [
    ("GCCAD200PVC", 200, "Air deck floor", 1765, 2.0, 1.37, 24, None, None, None, "Short", False),
    ("GCCAD230PVC", 230, "Air deck floor", 1895, 2.3, 1.37, 26, None, None, None, "Short", False),
    ("GCCAD250PVC", 250, "Air deck floor", 2125, 2.5, 1.61, 30, None, None, None, "Short", False),
    ("GCCAD280PVC", 280, "Air deck floor", 2255, 2.8, 1.61, 33, None, None, None, "Short", False),
    ("GCCAD320PVC", 320, "Air deck floor", 2565, 3.2, 1.55, 36, None, None, None, "Short", False),
    ("GCCAD200PVCALF", 200, "Aluminium floor", 1824, 2.0, 1.39, 28, None, None, None, "Short", False),
    ("GCCAD230PVCALF", 230, "Aluminium floor", 1940, 2.3, 1.39, 31, None, None, None, "Short", False),
    ("GCCAD250PVCALF", 250, "Aluminium floor", 2220, 2.5, 1.58, 37, None, None, None, "Short", False),
    ("GCCAD280PVCALF", 280, "Aluminium floor", 2320, 2.8, 1.61, 42, None, None, None, "Short", False),
    ("GCCAD320PVCALF", 320, "Aluminium floor", 2565, 3.2, 1.61, 48, None, None, None, "Short", False),
]
STINGER = [
    ("GCSTIN240PVC", 240, "PVC", 3320, 2.4, 1.54, 33, 3, 296, 6, "Short", True),
    ("GCSTIN260PVC", 260, "PVC", 3475, 2.6, 1.54, 37, 4, 340, 6, "Short", True),
    ("GCSTIN290PVC", 290, "PVC", 3550, 2.9, 1.7, 43, 4, 375, 15, "Short", True),
    ("GCSTIN310PVC", 310, "PVC", 4455, 3.1, 1.7, 50, 5, 550, 20, "Short", False),
    ("GCSTIN340PVC", 340, "PVC", 4915, 3.4, 1.7, None, 5, 660, 20, "Short", False),
    ("GCSTING360PVC", 360, "PVC", 5480, 3.6, 1.7, None, 6, 690, 25, "Short", False),
    ("GCSTIN240HYP", 240, "Hypalon", 5105, 2.4, 1.54, 33, 3, 296, 6, "Short", False),
    ("GCSTIN260HYP", 260, "Hypalon", 5587, 2.6, 1.54, 37, 4, 340, 6, "Short", False),
    ("GCSTIN290HYP", 290, "Hypalon", 6135, 2.9, 1.7, 43, 4, 375, 15, "Short", True),
    ("GCSTIN310HYP", 310, "Hypalon", 6870, 3.1, 1.7, 50, 5, 550, 20, "Short", False),
    ("GCSTIN340HYP", 340, "Hypalon", 8525, 3.4, 1.7, None, 5, 660, 20, "Short", False),
    ("GCSTING360HYP", 360, "Hypalon", 9110, 3.6, 1.7, None, 6, 690, 25, "Short", False),
]
SNIPER = [
    ("GCSNIP270PVC", 270, "PVC", 4640, 2.7, 1.7, 57, 4, 390, 15, "Short", False),
    ("GCSNIP290PVC", 290, "PVC", 4805, 2.9, 1.7, 59, 5, 480, 20, "Short", False),
    ("GCSNIP310PVC", 310, "PVC", 5370, 3.1, 1.7, 62, 6, 550, 20, "Short", False),
    ("GCSNIP340PVC", 340, "PVC", 6430, 3.4, 1.7, 71, 7, 600, 25, "Short", False),
    ("GCSNIP360PVC", 360, "PVC", 6950, 3.6, 1.7, 75, 7, 630, 30, "Short", False),
    ("GCSNIP380PVC", 380, "PVC", 7475, 3.8, 1.7, 83, 7, 650, 30, "Short", False),
    ("GCSNIP420PVC", 420, "PVC", None, 4.2, None, None, None, None, 40, None, False),
    ("GCSNIP460PVC", 460, "PVC", None, 4.6, None, None, None, None, 50, None, False),
    ("GCSNIP270HYP", 270, "Hypalon", 6770, 2.7, 1.7, 57, 4, 390, 15, "Short", False),
    ("GCSNIP290HYP", 290, "Hypalon", 7111, 2.9, 1.7, 59, 5, 480, 20, "Short", False),
    ("GCSNIP310HYP", 310, "Hypalon", 7925, 3.1, 1.7, 62, 6, 550, 20, "Short", False),
    ("GCSNIP340HYP", 340, "Hypalon", 10085, 3.4, 1.7, 71, 7, 600, 25, "Short", False),
    ("GCSNIP360HYP", 360, "Hypalon", 10950, 3.6, 1.7, 75, 7, 630, 30, "Short", False),
    ("GCSNIP380HYP", 380, "Hypalon", 11873, 3.8, 1.7, 83, 7, 650, 30, "Short", False),
    ("GCSNIP420HYP", 420, "Hypalon", None, 4.2, None, None, None, None, 40, None, False),
    ("GCSNIP460HYP", 460, "Hypalon", None, 4.6, None, None, None, None, 50, None, False),
]
ASSAULT = [
    ("GCASS420HYP", 420, "Hypalon", 23620, 4.2, 1.99, 192, 7, 820, 60, "Long", False),
    ("GCASS460HYP", 460, "Hypalon", 31400, 4.6, 2.0, 220, 8, 895, 90, "Long", False),
    ("GCASS520HYP", 520, "Hypalon", 32545, 4.8, 2.26, 420, 10, 907, 115, "Long", False),
    ("GCASS620HYP", 620, "Hypalon", 54050, 6.2, 2.4, 700, 12, 1207, 150, "Long", False),
]
RAPTOR = [
    ("GCRAP330HYP", 330, "Hypalon", 18695, 3.3, 1.84, 160, 5, 550, 30, "Long", False),
    ("GCRAP360HYP", 360, "Hypalon", 20115, 3.6, 2.13, 178, 6, 614, 40, "Long", False),
    ("GCRAP380HYP", 380, "Hypalon", None, 3.8, 2.13, 181, 7, 692, 50, "Long", False),
    ("GCRAP420HYP", 420, "Hypalon", 27362, 4.2, 2.13, 309, 8, 791, 70, "Long", False),
    ("GCRAP480HYP", 480, "Hypalon", 31340, 4.8, 2.13, 340, 9, 912, 70, "Long", False),
    ("GCRAP520HYP", 520, "Hypalon", None, 5.2, 2.46, 516, 10, 1058, 90, "Long", False),
    ("GCRAP580HYP", 580, "Hypalon", 44200, 5.8, 2.5, 600, 12, 1188, 115, "Extra-long", False),
    ("GCRAP660HYP", 660, "Hypalon", 60850, 6.6, 2.6, 740, 12, 1287, 200, "Extra-long", False),
    ("GCRAP700HYP", 700, "Hypalon", 76500, 7.0, 2.7, 850, 13, 1366, 250, "Extra-long", False),
    ("GCRAP800HYP", 800, "Hypalon", 95366, 8.0, 3.1, 1050, 15, 1588, 350, "Extra-long", False),
    ("GCRAP860HYP", 860, "Hypalon", 101775, 8.6, 3.2, 1550, 15, 1990, 450, "Extra-long", False),
]
SUP = [("GCSUP11", 11, "11 ft", 890, 3.35, None, None, 1, None, None, None, True)]

FAMILIES = [
    {
        "slug": "cadet", "name": "Cadet", "label": "The fold-away boat",
        "best": "camping and caravan trips, and boat owners who need a small boat to get ashore",
        "intro": "The Cadet rolls up into a bag, fits in your car boot and pumps up on the beach. It is our lightest and simplest boat, and the easiest way to get on the water without a trailer.",
        "whys": ["Rolls up into a bag and fits in your car boot", "Light enough for two people to carry (24 to 48 kg)", "Pump, oars, seat, repair kit and dry bag included"],
        "notFor": "Choppy bays or standing up to fish all day. For that, look at the Stinger or Sniper.",
        "uses": ["camping", "yacht"],
        "guides": [
            {"title": "As a small boat for your yacht", "steps": ["Pick a 230 or 250: room for two adults and the shopping.", "Store it rolled up in its bag on board.", "Pump it up on deck, lower it over the side, and row or motor ashore.", "Rinse and dry it before you roll it away."]},
            {"title": "On a camping trip", "steps": ["Pick a 200 or 230 with the air deck floor: the lightest to carry.", "Pack it in the boot with the pump and oars.", "Pump it up on the sand and explore calm lakes, rivers and inlets."]},
        ],
        "variantNote": "Air deck floor: lighter and packs smaller. Aluminium floor: firmer underfoot and better for gear.",
        "included": ["Heytex PVC air tubes", "Air deck or aluminium floor", "Removable seat", "Keel guard and rub strip", "Foot pump, oars, repair kit and dry bag"],
        "options": [],
        "models": CADET,
    },
    {
        "slug": "stinger", "name": "Stinger", "label": "The everyday small boat",
        "best": "getting ashore from your yacht, fishing creeks and rivers, or a first boat",
        "intro": "The Stinger has a solid metal bottom with air tubes around it. That means a smoother, drier ride than a roll-up, while still being light enough to lift onto a ute or a boat rack.",
        "whys": ["Solid aluminium bottom for a smoother, drier ride", "Light enough to lift onto a ute or boat rack", "Choose standard PVC tubes or longer-life Hypalon"],
        "notFor": "Big groups or long trips on open water. For that, look at the Assault or Raptor.",
        "uses": ["yacht", "fishing"],
        "guides": [
            {"title": "As a small boat for your yacht", "steps": ["A 240 or 260 suits most yacht lifting arms (davits).", "Choose Hypalon if it will sit in the sun all year.", "A small 2.5 to 6 hp outboard is all it needs."]},
            {"title": "For creek and river fishing", "steps": ["A 290 or 310 fits two people, rods and an esky.", "A 9.9 to 20 hp outboard gets you around quickly.", "Launch off a ute or small trailer, straight from the beach."]},
            {"title": "As a first family boat", "steps": ["A 340 or 360 carries 5 to 6 people.", "Keep everyone seated and never go over the people limit on the plate."]},
        ],
        "variantNote": "PVC: great value if the boat is stored under cover. Hypalon: lasts longer in full sun and includes a boat cover.",
        "included": ["Powder-coated aluminium hull", "PVC or Hypalon air tubes", "Removable seat", "Lifting points and towing eyes", "Keel guard and heavy-duty rub strip", "Foot pump, oars, repair kit and dry bag", "Boat cover (Hypalon versions)"],
        "options": [],
        "models": STINGER,
    },
    {
        "slug": "sniper", "name": "Sniper", "label": "The fishing and family runabout",
        "best": "fishing standing up and small family trips on calm bays",
        "intro": "The Sniper has a flat aluminium floor you can stand and walk on, storage up front for gear, and room for up to 7 people. Add a steering console and it becomes a proper little runabout.",
        "whys": ["Flat floor you can stand and walk on", "Storage up front for rods and gear", "Carries up to 7 people; add a steering console"],
        "notFor": "Carrying in a car or skiing behind. For that, look at the Cadet or Assault.",
        "uses": ["fishing", "family"],
        "guides": [
            {"title": "For stand-up fishing", "steps": ["A 310 or 340 gives you a big flat floor for 2 to 3 anglers.", "Add the steering console so you can drive standing up.", "Keep rods and wet gear in the front locker."]},
            {"title": "For family island trips", "steps": ["A 360 or 380 carries up to 7 people.", "Add the shade top (Bimini) and an extra seat.", "Stick to calm, protected water and carry your state's safety gear."]},
        ],
        "variantNote": "PVC: great value if the boat is stored under cover. Hypalon: lasts longer in full sun and includes a boat cover.",
        "included": ["Powder-coated aluminium hull", "Double aluminium flat floor", "Front storage locker and step", "PVC or Hypalon air tubes", "Removable seat", "Keel guard and heavy-duty rub strip", "Foot pump, oars, repair kit and dry bag"],
        "options": ["Steering console", "Extra seat", "Shade top (Bimini)"],
        "models": SNIPER,
    },
    {
        "slug": "assault", "name": "Assault", "label": "The family fun boat",
        "best": "skiing, tubing and big family days out on the bay",
        "intro": "The Assault is a sporty boat for the whole crew: stand-up steering, comfy stitched seats, a ski pole, a built-in fuel tank and a floor that drains water away by itself.",
        "whys": ["Stand-up steering wheel and comfy seats", "Room for 7 to 12 people", "Ski pole, built-in fuel tank, water drains away by itself"],
        "notFor": "Carrying by hand or on a roof. This is a trailer boat.",
        "uses": ["family", "watersports"],
        "guides": [
            {"title": "For skiing and tubing", "steps": ["A 460 or 520 carries 8 to 10 people.", "Tow from the ski pole, and always have a spotter watching the skier.", "Add the roll bar for shade and a higher tow point."]},
            {"title": "For coastal day trips", "steps": ["A 520 or 620 has the deepest hull for choppier water.", "Fill the built-in tank and plan your fuel before you go.", "Check the weather and carry offshore safety gear for your state."]},
        ],
        "variantNote": "All Assaults use ORCA Hypalon tubes, made for full sun and salt.",
        "included": ["ORCA Hypalon air tubes", "Powder-coated aluminium hull", "Stand-up steering console", "Diamond-stitched seats", "Ski pole", "Built-in fuel tank", "Self-draining floor and bilge pump", "Foot pump, oars, repair kit and dry bag"],
        "options": ["Roll bar ($1,070, 420 and 460)", "Side steps ($209)", "T-top shade", "Sun deck", "Stereo"],
        "models": ASSAULT,
    },
    {
        "slug": "raptor", "name": "Raptor", "label": "The premium big-water boat",
        "best": "long days out, trips along the coast, and owners of large yachts",
        "intro": "The Raptor is our top boat. Stitched seats, deck and docking lights, a swim platform with ladder, and sizes from a 3.3 m luxury yacht tender to an 8.6 m boat for 15 people.",
        "whys": ["Stitched seats, deck lights and a swim ladder", "From a 3.3 m yacht tender to an 8.6 m ocean boat", "Built for bigger, rougher water"],
        "notFor": "A tight budget. Our Stinger and Sniper give you plenty of boat for less.",
        "uses": ["watersports", "family", "yacht"],
        "guides": [
            {"title": "As a luxury tender for a big yacht", "steps": ["A 330 or 360 matches a large motor yacht.", "Check your crane or platform can lift 160 to 180 kg plus the engine.", "Lights make night-time returns to the yacht easy."]},
            {"title": "For long days and coastal trips", "steps": ["A 580 to 860 carries 12 to 15 people.", "Plan fuel and weather before you head out.", "Carry offshore safety gear and log your trip with your local marine rescue."]},
        ],
        "variantNote": "All Raptors use ORCA Hypalon tubes, made for full sun and salt.",
        "included": ["ORCA Hypalon air tubes", "Powder-coated aluminium hull", "Steering console", "Diamond-stitched seats", "LED floor and docking lights", "Swim platform with ladder", "Built-in fuel tank", "Self-draining floor and bilge pump", "Ski pole"],
        "options": ["Roll bar", "T-top shade", "Sun deck", "Stereo", "Underwater lights", "Shower kit"],
        "models": RAPTOR,
    },
    {
        "slug": "paddleboard", "name": "Stand-up Paddleboard", "label": "The add-on for your boat",
        "best": "exploring the shallows your boat can't reach",
        "intro": "An 11 ft inflatable paddleboard with paddle, pump and carry bag. Throw it in the boat and explore the shallows.",
        "whys": ["11 ft long, packs into a bag", "Paddle, pump and carry bag included", "In stock now"],
        "notFor": "", "uses": [], "guides": [], "variantNote": "",
        "included": ["Inflatable board", "Paddle", "Pump", "Carry bag"], "options": [],
        "models": SUP,
    },
]

USES = [
    {"slug": "family-days", "title": "Family days out", "d": "Picnics, swimming spots and sandbars with the kids.", "w": ["Steady and hard to tip, even with kids moving around", "Room for everyone, plus the esky"], "families": ["sniper", "assault"], "picks": ["GCSNIP360PVC", "GCASS460HYP", "GCSTING360PVC"]},
    {"slug": "fishing", "title": "Fishing", "d": "Creeks, rivers, estuaries and calm bays.", "w": ["Launch straight off the beach or a ramp", "Flat floor options so you can stand and cast"], "families": ["stinger", "sniper"], "picks": ["GCSTIN290PVC", "GCSNIP310PVC", "GCSNIP340PVC"]},
    {"slug": "yacht-tenders", "title": "Getting ashore from your yacht", "d": "A small boat that comes with your big one.", "w": ["Light to lift onto your boat or davits", "Packs away when you don't need it"], "families": ["cadet", "stinger"], "picks": ["GCCAD250PVC", "GCSTIN260PVC", "GCRAP330HYP"]},
    {"slug": "camping", "title": "Camping and caravan trips", "d": "Throw it in the car and pump it up at the beach.", "w": ["No trailer needed", "Rolls into a bag that fits in the boot"], "families": ["cadet"], "picks": ["GCCAD230PVC", "GCCAD250PVC", "GCCAD280PVCALF"]},
    {"slug": "water-sports", "title": "Water sports and exploring", "d": "Skiing, tubing, diving and island trips.", "w": ["Ski pole and power for towing", "Bigger, comfier boats for longer days"], "families": ["assault", "raptor"], "picks": ["GCASS520HYP", "GCRAP480HYP", "GCRAP660HYP"]},
]

out = {"source": "GC Inflatables pricing and specs, July 2026 (RRP incl. GST)", "families": [], "uses": USES}
for f in FAMILIES:
    rows = f.pop("models")
    models = []
    for (code, size, variant, rrp, L, W, kg, ppl, load, hp, shaft, stock) in rows:
        if rrp is None:
            status = "coming_soon"
        elif stock:
            status = "in_stock"
        else:
            status = "made_to_order"
        name = f"{f['name']} {size}" if f["slug"] != "paddleboard" else "GC Stand-up Paddleboard"
        models.append({
            "sku": code, "family": f["slug"], "size": size, "variant": variant,
            "name": name, "fullName": f"{name} {variant}" if f["slug"] != "paddleboard" else name,
            "price": rrp, "length": L, "width": W, "weight": kg, "people": ppl,
            "maxLoad": load, "maxHp": hp, "shaft": shaft, "status": status,
        })
    f["models"] = models
    out["families"].append(f)

p = pathlib.Path(__file__).resolve().parent.parent / "data" / "boats.json"
p.write_text(json.dumps(out, indent=2, ensure_ascii=False))
print("wrote", p, sum(len(f["models"]) for f in out["families"]), "models")
