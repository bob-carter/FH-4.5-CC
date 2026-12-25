// Body Characteristics, part 3 (Bestial cont., Fantastical, Tentacle)
G("Non-Human","Bestial",0);
X("Twitchy Antennae",{"RES@CUR/":2,"RES@ENTH/":2},{note:"Resistance vs Curse Rolls and Enthrallment Traits is halved."});
X("Nosey Snout",{});
X("Beast Tongue",{AP:1,"STR@O":-20},{t:[["Rough (+5 Sens on Oral Lewd/Violate)",{}],["Forked (Hallucikinesis −1 tier cost)",{}],["Extremely Long (Physical Offensive; Tongue part)",{},{},[],[["Tongue",20,-20]]]],inc:"Multi-Tailed: Immediate"});
X("Sharp Fangs",{AP:1});
X("Dangerous Claws",{},{t:[["Hands: Short (+10 ATT claws)",{},{},[["Claw attack",{ATT:10},1],["Held items in arms (−5 OFF)",{OFF:-5}]]],["Hands: Long (+10 EPD claws)",{},{},[["Claw attack",{EPD:10},1],["Held items in arms (−10 OFF)",{OFF:-10}]]],["Hands: Pincers (+10 GRA)",{},{},[["Claw grapple",{GRA:10},1],["Held items in arms (−20 OFF)",{OFF:-20}]]],["Hands: Retractable",{},{},[["Held items while enabled (−10 OFF)",{OFF:-10}]]],["Feet: Short (+10 ATT legs)",{},{},[["Leg attack",{ATT:10},1]]],["Feet: Long (+10 EPD legs)",{},{},[["Leg attack",{EPD:10},1]]],["Feet: Jagged",{}],["Feet: Retractable",{}]]});
X("Padded Paws",{});
X("Fuzzy Fluff",{},{inc:"Shiny Scales,Plushy Plumage,Slippery Slime",t:[["Extra Fluffy",{}],["Friend Shaped",{}],["Slick",{}],["Wooly",{}],["Spines",{}]]});
X("Shiny Scales",{},{inc:"Fuzzy Fluff,Plushy Plumage,Slippery Slime",t:[["Heat Lover",{}],["Reflective",{}],["Aquatic",{}],["Shed Skin",{}],["Natural Armor",{},{DNEG:"floor(HPMAX/10)"}]]});
X("Plushy Plumage",{},{inc:"Fuzzy Fluff,Shiny Scales,Slippery Slime",t:[["Eye of the Storm",{}],["Downery",{}],["Waterproof",{}],["Vibrant",{}],["Sky Dancer",{},{},[["Airborne (+1 AP)",{AP:1}]]]]});
X("Slippery Slime",{},{inc:"Fuzzy Fluff,Shiny Scales,Plushy Plumage",t:[["Sponge",{}],["Mud Bath",{}],["Permeability",{}],["Super Slippery",{},{},[["Escaping bound parts (×2)",{"ESC*":2},1]]],["Thick Coating",{}]]});
X("Serpentine Creature",{"ESC@SNAKE":10},{inc:"Multi-Legged,Prehensile Tail,Fresh Flora,Handicapped: Missing Leg,Cybernetics: Leg Mod,Battle Dancer,Right To Bear Legs",parts:[["Snake Body",40,0,"SEN_SNAKE"]],fl:{noLegs:1}});
X("Exotic Meat",{},{req:"cock",t:[["Tying The Knot",{}],["Bumpy Ride (+5 opp. Sens; 2 dmg)",{"VIO@CK":-5}],["Drill Bit (Cock Violate ×2)",{"VIO@CK*":2},{},[],[],{cockDmgX:1}],["Prehensile Worm (Cock Violate ½)",{"VIO@CK/":2}]]});

G("Non-Human","Fantastical",0);
X("Multi-Armed",{},{v:["Extra arms",2,6],f:{AP:"V",OFF:"-5*V"},inc:"Multi-Tailed,Multi-Tentacled,Armless,Divine Right Hand",note:"−1 AP and −10 EVA per bound arm. Opponents gain +5 Offensive per extra arm."});
X("Armless",{},{inc:"Handicapped: Missing Arm,Multi-Armed,Cybernetics: Arm Mod,Divine Right Hand",fl:{noArms:1}});
X("Multi-Legged",{},{v:["Extra legs",1,8],f:{EVA:"min(12,2*V)"},inc:"Handicapped,Legless,Serpentine Creature",note:"−10 EVA per leg at 0 HP. Evasion disabled if any leg is bound."});
X("Legless",{},{inc:"Handicapped,Multi-Legged,Serpentine Creature,Fresh Flora,Cybernetics: Leg Mod,Battle Dancer,Right To Bear Legs,group:Movement",fl:{noLegs:1,evaDice:10}});
X("Multi-Headed",{},{v:["Extra heads",1,7],note:"Opponents gain +10 Attack per extra head when targeting heads. −10 to OFF/EVA/ESC/STR/RES per head at 0 HP."});
X("Headless",{},{inc:"Mind,Voice,Personality,Hair,Eyes,Lips,Hypnotic Suggestion,Honeyed Words,Hypnagogic Tone,Help Me,Autosuggestion,Command,Task,Triggered",fl:{noHead:1}});
X("Off With Their Head",{},{inc:"group:Form,group:Height,group:Breast,group:Nipples,group:Pussy,group:Clit,group:Ass,group:Womb,group:Cock,group:Balls,Dangerous Claws,Padded Paws,Serpentine Creature,Exotic Meat,Multi-Armed,Armless,Multi-Legged,Legless,Multi-Headed,Headless,Multi-Breasted,Detachable,Gemstone Host,Refined Automatonic Pacification Equipment (R.A.P.E),Vore-ior,Cryptoid Symbiont,Battle Dancer,Right To Bear Legs,group:Movement",fl:{onlyHead:1}});
const MB=(n,mm,ev)=>[n,{},{MM:mm+"*2*V",EVA:(-ev)+"*2*V"}];
X("Multi-Breasted",{},{req:"breast",v:["Extra pairs",1,3],t:[MB("Ironing Board",100,1),MB("Super Itty Bitty Tits",125,2),MB("Itty Bitty Tits",150,3),MB("Perfect Pear",175,4),MB("Mana Jugs",200,5),MB("Massive Mana Jugs",225,6),MB("Gargantuan Mana Jugs",250,7)],note:"Extra pairs: 1 → ×2, 2 → ×4, 3 → ×6 (also applies to MJ and lactation Mana loss). Nipple MR bonus (2/4/6/8/10/12/14 by nipple size) uses the same multiplier."});
X("Lead Weight",{EVA:-25,ESC:25,STR:25,"BPD*":2},{inc:"Feather Weight",c:[["During Penetration (Stage 1+): +25 Violate",{VIO:25}]],fl:{dmgTakenHalf:1}});
X("Feather Weight",{EVA:25,ATT:25,LEW:25,ESC:-25,STR:-25,"WC/":2},{inc:"Lead Weight",fl:{dmgTakenX:2}});
X("Rooted",{},{c:[["Entrenched (EVA dice d10)",{},0]]});
X("Extreme Stretchiness",{});
X("Divine Right Hand",{},{inc:"Handicapped: Missing Arm,Multi-Armed,Armless",t:["Justice","Care","Truth","Favor","Protection","Skilled","Reach"].map(n=>[n,{}])});
X("Fresh Flora",{},{inc:"Handicapped: Missing Leg,Multi-Legged,Legless,Serpentine Creature,Cybernetics: Leg Mod,Battle Dancer,Right To Bear Legs,group:Movement",parts:[["Roots",40,-10]],fl:{noLegs:1},t:["No Ability","Photosynthesis","Aromatherapy","Root Network"].map(n=>[n,{}]),note:"Incompatible with every Bestial Characteristic and Funny Funga (except a Mushroom Host)."});
X("Funny Funga",{},{t:[["Small",-40],["Medium",-20],["Large",0],["Massive",20]].map(x=>[x[0],{},{},[],[["Mushroom Cap",1,x[1]]]]),t2:["No Ability","Mycelial Network","Mushroom Host","Infectious Spores","Edible Cap"].map(n=>[n,{}]),note:"Incompatible with every Bestial Characteristic and Fresh Flora (except as a Mushroom Host)."});
X("Amorphous Blob",{},{t:[["Solid",{}],["Semi-Solid",{}],["Liquid",{}]],note:"State can be switched for 0 AP."});
X("True Shapeshifter",{});
X("Divide & Conquer",{});
X("Detachable",{});
X("Avatar",{});
X("Undead",{"SEN/":2},{cp:20,inc:"Metallic Frame,Refined Automatonic Pacification Equipment (R.A.P.E)"});
X("Gemstone Host",{},{t:[["Devil’s Blessing",{}],["Power Core",{}]],inc:"Metallic Frame,Refined Automatonic Pacification Equipment (R.A.P.E),Miasma Immunity,Perfect Miasma Control",note:"Damage bonus and Curse vulnerability scale with Pleasure tier (0 / 1–199 / 200–399 / 400–599 / 600–799 / 800+). The gemstone has its own Level, OD, MM and MR (Devil’s Blessing 5 OD / 100 MM / 10 MR; Power Core 10 / 50 / 5)."});
X("Cybernetics",{},{inc:"Metallic Frame,Refined Automatonic Pacification Equipment (R.A.P.E)",kAll:{RES:-1,MR:-2},k:[
 ["Head: Antivirus",{},5],["Head: Firewall",{},5],["Head: Encryption",{},5],["Eye: Calibration",{ATT:2},2],["Eye: LCD Color Shift",{},1],["Eye: Light Filter",{},1],
 ["Lip: Softness",{"LEW@O":4},5],["Lip: Suction",{"VIO@O":4},5],["Lip: Hold",{"STR@O":4},5],
 ["Arm: Boost",{EPD:4},15],["Arm: Precision",{ATT:2,LEW:2},2],["Arm: Tension",{GRA:2,ESC:2},2],
 ["Leg: Boost (Battle Dancer)",{EPD:4},15],["Leg: Speed",{EVA:2},2],["Leg: Coiled",{ESC:2,ATT:2},2],
 ["Main Body: Strength",{BPD:2},30],["Main Body: Reinforced",{WC:4},15],["Main Body: Balance",{ATT:2},5],["Main Body: Resilient",{STR:2},5],["Main Body: Heart",{},1],["Main Body: Spine",{},1],
 ["Magicktech: Overclock",{},1],["Magicktech: Absorber",{},10],["Magicktech: Soul Lifter",{},1],
 ["Ass: Mana Tank",{MM:100},10],["Ass: Stretchable",{"VIO@A":4},5],["Ass: Squeeze",{"STR@A":4},5],
 ["Breast: Mana Tank",{MM:100},10],["Breast: Milk Tap",{},10],["Breast: Dispenser",{},1],
 ["Nipple: Double Barrel",{},1],["Nipple: Lightning Rod",{},1],["Nipple: Auto-Stimulate",{},1],
 ["Pussy: Slick",{"LEW@P":4},5],["Pussy: Velvet",{"VIO@P":4},5],["Pussy: Tight",{"STR@P":4},5],
 ["Clit: Mini Barrier",{},1],["Clit: Magic Button",{},1],["Clit: Auto-Stimulate",{},1],
 ["Womb: Mana Circuit",{},1],["Womb: Incubator",{},1],["Womb: Item Factory",{},1],
 ["Cock: Control",{},5],["Cock: Solid",{"VIO@CK":4},5],["Cock: Width",{"STR@CK":4},5],
 ["Balls: Cannon Blast",{},1],["Balls: Semen Tank",{MM:200},10],["Balls: Energized",{IMPR:4},5],
 ["Wings: Steel Flight",{},5],["Ears: Sound Damper",{},1],["Horns: Devil Horns",{},1],["Antennae: Frequency Dial",{},1],["Tail: Metal Aliment",{},1],["Multi-Tailed: Hydra",{},1],["Snout: Scent Dial",{},1],["Tongue: Metal Twister",{"OFF@TONGUE":1},5],["Fangs: Razor Edge",{},1],["Claws: Sharpen",{EPD:2},30],["Paws: Synthetic Step",{},1],["Serpentine: Living Chain",{},1],["Exotic Meat: Double Pounder",{},1],["Multi-Armed: Coordination",{},1],["Multi-Legged: Stabilizer",{},1],["Multi-Headed: Hard Headed",{},1],["Multi-Breasted: Back Support",{},1],["Tentacle: Malleable",{"GRA@TENT":1,"LEW@TENT":1,"VIO@TENT":1},10],["Multi-Tentacled: Unnerved",{},1]
],note:"Each Mod: −1 Resistance and −2 MR. Damage to cybernetic Head/Arm/Leg/Main Body/Tail/Long Tongue/Snake Body/Tentacle is halved (not Sensitivity damage)."});
X("Metallic Frame",{"SEN/":2},{inc:"Habitual Defense,Gemstone Host,Cybernetics,Undead,Cryptoid Symbiont,group:Animakinesis,Hardened Body,Regeneration,Lewd Healing,Determined,group:Sensitivity"});
X("Refined Automatonic Pacification Equipment (R.A.P.E)",{"MR*":0},{inc:"group:Form,group:Height,group:Mind,group:Voice,group:Personality,group:Hair,group:Eyes,group:Lips,group:Breast,group:Nipples,group:Pussy,group:Clit,group:Ass,group:Womb,group:Cock,group:Balls,Habitual Defense,Cybernetics,Undead,Cryptoid Symbiont,Animakinesis,Hardened Body,Regeneration,Lewd Healing,Determined,Sensitivity",enemy:1,t:[["Battery: Feathery (500 Mana)",{}],["Battery: Light (1000)",{}],["Battery: Medium (2000)",{}],["Battery: Heavy (3000)",{}],["Battery: Cumbersome (4000)",{}],["Battery: Leaden (5000)",{}]],note:"Enemy only. MM is a battery (set Max MM manually); MR is 0. Choose Power Source, Movement, Integrated Pacification Equipment and Form."});
X("Vore-ior",{});
X("Cryptoid Symbiont",{},{inc:"Metallic Frame,Refined Automatonic Pacification Equipment (R.A.P.E)",t:[["Internal",{}],["External",{}]]});

G("Tentacle","Main",1);
const TENT=[["Tentacle",20,-20,"SEN_TENT"]];
X("Lean",{AP:1},{d:"No bonuses or penalties.",parts:TENT});
X("Loving",{AP:1,"LEW@TENT":10,"ATT@TENT":-10,"CUR@TENT":-10},{parts:TENT,d:"+10 Tentacle Lewd; −10 Tentacle Attack & Curse."});
X("Flexible",{AP:1,"GRA@TENT":10,"ATT@TENT":-10,"VIO@TENT":-10},{parts:TENT,d:"+10 Tentacle Grapple; −10 Tentacle Attack & Violate."});
X("Aggressive",{AP:1,"VIO@TENT":10,"LEW@TENT":-10,"EVA@TENT":-10},{parts:TENT,d:"+10 Tentacle Violate; −10 Tentacle Lewd & Evasion."});
X("Barded",{AP:1,"ATT@TENT":10,"LEW@TENT":-10,"VIO@TENT":-10},{parts:TENT,d:"+10 Tentacle Attack; −10 Tentacle Lewd & Violate."});
X("Twitchy",{AP:1,"EVA@TENT":10,"GRA@TENT":-10,"CUR@TENT":-10},{parts:TENT,d:"+10 Tentacle Evasion; −10 Tentacle Grapple & Curse."});
X("Malicious",{AP:1,"CUR@TENT":10,"GRA@TENT":-10,"EVA@TENT":-10},{parts:TENT,d:"+10 Tentacle Curse; −10 Tentacle Grapple & Evasion."});
G("Tentacle","Secondary",2); FROM("Lewd Focused");
X("Multi-Tentacled",{},{_from:"(Only One Can Be Chosen Per Character)",v:["Extra tentacles",1,19],f:{AP:"V"},inc:"Multi-Tailed: Immediate,Beast Tongue,Horny,Multi-Armed,Early Sacrifice Exchange,Battle Dancer,group:Technique",note:"Opponents gain +4 Offensive per tentacle when targeting tentacles. Damage to tentacles also damages the Main Body."});
X("Tentacle Polymorphism",{});
X("Tentacle Abomination",{},{enemy:1,t:[["Singular Type",{}],["Hydra Type",{}],["Internal Organ Type",{},{AP:"floor(HPMAIN/10)"}]]});
X("Modification Tentacle",{},{inc:"Scrubber Tentacle,Milker Tentacle,Bloom Tentacle,Knotty Tentacle,Bumpy Tentacle,Girthy Tentacle,Slippery Tentacle,Egg Laying Tentacle"});
X("Scrubber Tentacle",{},{inc:"Modification Tentacle,Milker Tentacle,Bloom Tentacle,Knotty Tentacle,Bumpy Tentacle,Girthy Tentacle,Slippery Tentacle,Egg Laying Tentacle"});
X("Milker Tentacle",{},{inc:"Modification Tentacle,Scrubber Tentacle,Bloom Tentacle,Knotty Tentacle,Bumpy Tentacle,Girthy Tentacle,Slippery Tentacle,Egg Laying Tentacle"});
X("Bloom Tentacle",{},{inc:"Modification Tentacle,Scrubber Tentacle,Milker Tentacle,Knotty Tentacle,Bumpy Tentacle,Girthy Tentacle,Slippery Tentacle,Egg Laying Tentacle"});
X("Roper Tentacle",{"LEW@TENT":-10,"VIO@TENT":-10});
X("Stalker Tentacle",{});
X("Spindly Tentacle",{"EVA@TENT":-15});
X("Knotty Tentacle",{});
X("Bumpy Tentacle",{"VIO@TENT":-5},{note:"+5 to opponent Sensitivity Roll on every Tentacle Violate."});
X("Girthy Tentacle",{"VIO@TENT":-20},{note:"+20 to opponent Sensitivity Roll on successful Violate at Stage 2+."});
X("Slippery Tentacle",{"VIO@TENT":10,"GRA@TENT":-10,"ESC@TENT":-10});
X("Egg Laying Tentacle",{});
