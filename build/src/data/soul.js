// Soul Characteristics
BOOK("Soul","SoulCharacteristics");
const ELEM=["Incendium","Fulgur","Glacialis","Terra","Ventus","Nympha","Sacratus","Malignus"];
G("Idios Kosmos","",0);
X("Utility Mage",{},{inc:"One Spell Pony,Magic Null,Polemokinesis"});
X("One Spell Pony",{},{inc:"Utility Mage,Magic Null,Talisman User",t:[["Combat Spells",{}],["Mana Barrier",{}],["Magic Trait Spell",{}]]});
X("Mana Barrier",{},{inc:"Magic Null",fl:{barrier:1},k:[["Shatter Resistant",{},1],["Elemental Absorption",{},1],["Counter Barrier",{},1],["Energy Efficient Barrier",{},1],["Barrier Refund",{},1],["Bounce",{},1],["Barrier Guardian",{},1],["Heart Protection",{},1],["Barrier Burst",{},1]],note:"Choose two Specialties. Barrier Roll: d100 (d50 with Energy Efficient Barrier); costs Mana equal to the roll; needs at least 100 Mana (50 with Energy Efficient)."});
X("Chastity Barrier",{SEN_P:-20,SEN_CK:-20},{cp:-10,inc:"Magic Null",fl:{chastity:1}});
X("Power Inverter",{},{req:"Contrarian",t:[["Pleasure Powered",{},{},[],[],{dice:"invPP"}],["Mana Powered",{},{},[],[],{dice:"invMM"}],["Vitality Powered",{},{},[],[],{dice:"invHP"}],["Clothing Powered",{},{},[],[],{dice:"invCD"}]]});
X("Mana Powered",{},{_from:"Clothing Powered",inc:"Vitality Powered,Clothing Powered",fl:{dice:"MM"}});   // its rule text starts after Power Inverter's own Powered tables
X("Prodigious Spellslinger",{"SD*":2,"PP*":2},{inc:"Magic Null",note:"Spell Damage and PP earned doubled. Armory Creation: Materialized Weapon and Ammo Damage and Shield OD doubled."});
X("Elemental Affinity",{},{inc:"Elemental Imbalance",t:ELEM.map(e=>[e,{}])});
X("Elemental Imbalance",{},{inc:"Elemental Affinity",v:["Pairs",1,4]});
X("Magic Resistant",{},{inc:"Apparition,Magic Null"});
X("Magic Null",{},{inc:"Utility Mage,One Spell Pony,Mana Barrier,Chastity Barrier,Prodigious Spellslinger,Magic Resistant,Magical Girl Transformation,Polemokinesis,Apparition,Talisman User,Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation,Magic Devour"});
X("Mundane",{"MM*":0,"MR*":0},{inc:"Extra Extraordinary",fl:{mundane:1},note:"MM/MR from Body Characteristics convert to Resistance (MM ÷ 25, MR ÷ 5). HP and SP from Body Characteristics and Level Ups are doubled."});
X("Spellbound",{}); // 2026-11-21 Doc: no behaviour yet
X("Extra Extraordinary",{},{inc:"Mundane",fl:{extraX:1},note:"MM/MR from Body Characteristics and Level Ups doubled; HP for every body part fixed at 1."});
X("Miasma Immunity",{},{inc:"Gemstone Host,Perfect Miasma Control,Tainted"});
X("Perfect Miasma Control",{},{inc:"Gemstone Host,Miasma Immunity,Holy,Sacratus,Sanitization"});
X("Fundamental Force Imbalance",{},{k:[["Physical Resilience (+1 phys. DN, −2 HP)",{HP:-2},100],["Magic Resilience (+1 spell DN, −10 MM)",{MM:-10},100],["Vehement Resilience (+1 RES vs Curse, +1 Corruption)",{"RES@CUR":1,CORR:1},100],["Physical Vulnerability (+1 BPD, +1 phys. dmg taken)",{BPD:1},100],["Magic Vulnerability (+1 SD, +1 spell dmg taken)",{SD:1},100],["Vehement Vulnerability (−1 Corruption, −1 RES vs Curse)",{CORR:-1,"RES@CUR":-1},100]],note:"Max 200 points total, 100 per force."});
X("Henshin A Go Go Baby!",{},{note:"Switch between the Unpowered and Powered states with the Transformation bar at the top of the sheet."});
X("Magical Girl Transformation",{},{req:"Henshin A Go Go Baby!",inc:"Magic Null",t:[["Pure",{CORR:-10},{},[["Magical Girl State",{MM:1000,MR:20,OFF:5,EVA:5,ESC:5,STR:5,RES:5},0,"S.transformed"],["Civilian State (dice d10 for OFF/EVA/ESC/STR)",{},0,"!S.transformed"]]],["Fallen",{CORR:10},{},[["Magical Girl State",{MM:1500,MR:30,OFF:10,EVA:10,ESC:10,STR:10,RES:10},0,"S.transformed"],["Civilian State (dice d10 for OFF/EVA/ESC/STR)",{},0,"!S.transformed"]]]]});
X("Super Mode Transformation",{},{c:[["Super Mode active (d100, ×2 rolls/BPD/SD/MR/AP)",{"OFF*":2,"EVA*":2,"ESC*":2,"STR*":2,"BPD*":2,"SD*":2,"MR*":2,"AP*":2}],["Aftermath (halved)",{"OFF/":2,"REACT/":2,"BPD/":2,"SP/":2,"MR/":2,"AP/":2}]]});
X("Carnal Mode Transformation",{},{cp:10,c:[["Carnal Mode active (Lewd/Violate d100, no Lewd/Violate penalties)",{}]]});
X("Sexual Learning",{},{req:"personality"});
X("Draconic Spirit",{},{t:[["Scaly Defense",{},{DNEG:"floor(HPMAX/5)"}],["Reptilian Strength (BPD & PP ×2)",{"BPD*":2,"PP*":2}],["Mythical Might (SD & Mana cost ×2)",{"SD*":2}],["Debilitating Roar",{}],["Rapid Breath",{}],["Power Breath",{}],["Long Distant Breath",{}]],t2:[["No weakness",{}],["Western Origins (+10 Corruption)",{CORR:10}],["Eastern Origins (−10 Corruption)",{CORR:-10}],["Inexperienced",{}],["Hubris",{}],["Weak Spot",{}]]});
X("Immortal",{},{fl:{immortal:1}});
X("Apparition",{},{inc:"Magic Resistant,Magic Null",fl:{apparition:1,bodyOff:1},c:[["Made Physical (Milk / Semen / Anima / light)",{},0]]});
X("Holy",{},{cp:-100,inc:"Demonic,Malignus,group:Curse Traits"}); // "Because of their Blessed existence, they cannot use" Malignus and All Curse Traits (claim check v29)
X("Demonic",{},{cp:100,inc:"Holy,Sacratus,group:Sanitization,group:Blessing Traits"}); // "Because of their Damned existence, they cannot use" Sacratus, Sanitization and Blessing Traits (claim check v28)
X("Silver Heart",{},{cp:-50,req:"Demonic|Yin Yang Mastery"});
X("Tarnished Heart",{},{cp:50,req:"Holy|Yin Yang Mastery"});
X("Virtue Embodiment",{},{cp:-10,inc:"Sin Embodiment",t:[["Humility",{}],["Chastity",{}],["Temperance",{}],["Charity",{}],["Diligence",{}],["Patience",{}],["Kindness",{}]]});
X("Sin Embodiment",{},{cp:10,inc:"Virtue Embodiment",t:[["Pride",{}],["Lust (+40 PP every turn)",{}],["Gluttony",{}],["Greed",{}],["Sloth",{}],["Wrath (damage ×2, self-damage)",{"PD*":2}],["Envy",{}]]});
X("Energy Blast",{},{inc:"Polemokinesis"});
X("Inner Confidence",{},{v:["Net successes − failures",-99,99],f:{RES:"5*V"}});
X("Idol Love",{},{f:{RES:"4*EXPOSED-2*COVERED"},note:"Counts the 11 eligible body parts automatically from the clothing grid."});
X("Reserved Spirit",{"BAR*":2,"CHA*":2,"SHD*":2,"ESC*":2,"STR*":2,"RES*":2,"OFF/":2,"PD/":2,"SD/":2},{inc:"Reckless Drive,Master Of None,Master of One"});
X("Reckless Drive",{"OFF*":2,"PD*":2,"SD*":2,"BAR/":2,"CHA/":2,"SHD/":2,"ESC/":2,"STR/":2,"RES/":2},{inc:"Reserved Spirit,Master Of None,Master of One"});
X("Special",{TP:2,"OFF/":2,"EVA/":2,"BAR/":2,"CHA/":2,"SHD/":2,"RES/":2},{inc:"Master Of None,Master of One,Hard Worker",fl:{tpRate:2}});
X("Master Of None",{},{inc:"Master of One,Reserved Spirit,Reckless Drive,Special,Hard Worker",fl:{static50:1}});

G("Koinos Kosmos","",0);
const PT=[["Minor",2,10,1,50],["Moderate",4,20,2,100],["Major",6,30,3,150],["Monumental",8,40,4,200],["Magnificent",10,50,5,250]];
X("Polemokinesis",{},{inc:"Utility Mage,Energy Blast,Magic Null",k:[].concat(...PT.map(([n,r,h,s,mm])=>[[n+": unlocked (+"+mm+" MM)",{MM:mm},1],[n+": Roll penalty (−"+r+" GRA/ESC/STR)",{GRA:-r,ESC:-r,STR:-r},1],[n+": HP sacrifice (−"+h+" HP)",{HP:-h},1],[n+": Sensitivity (+"+s+")",{SEN:s},1]])),fl:{polemo:1},note:"Combat Spell damage by tier: Minor 4, Moderate 8, Major 16, Monumental 32, Magnificent 64. One penalty unlocks a tier; two double that tier's damage; three also halve its Mana cost."});
X("Dedicated Warrior",{},{k:[["+1 Physical Trait (500 MM)",{TPP:1,MM:-500},20],["+1 Roll Bonus (250 MM)",{MM:-250},100],["+1 BPD (125 MM)",{BPD:1,MM:-125},100],["+1 SP (50 MM)",{SP:1,MM:-50},100],["+1 HP (25 MM)",{HP:1,MM:-25},200],["+1 Physical Trait (20 MR)",{TPP:1,MR:-20},20],["+1 Roll Bonus (10 MR)",{MR:-10},100],["+1 BPD (5 MR)",{BPD:1,MR:-5},100],["+1 SP (2 MR)",{SP:1,MR:-2},100],["+1 HP (1 MR)",{HP:1,MR:-1},200]],note:"Cannot spend Mana. Roll Bonuses bought here go in the manual modifier column for the roll you choose."});
X("Vitality Powered",{},{inc:"Mana Powered,Clothing Powered",fl:{dice:"HP"}});
X("Clothing Powered",{},{inc:"Mana Powered,Vitality Powered",fl:{dice:"CD"}});
X("Chosen Discipline",{AP:1},{inc:"Multi-Tailed: Immediate",t:[["Physical (Spells disabled)",{}],["Magic (Physical Attacks disabled)",{}]]});
X("Battle Dancer",{AP:2},{inc:"Handicapped: Missing Leg,Legless,Serpentine Creature,Fresh Flora,Multi-Tailed: Immediate",f:{OFF:"-10*LEGSBOUND"},note:"+2 AP (Legs only) is lost while a leg is Bound or at 0 HP; −10 Offensive per Bound/0 HP leg is applied automatically."});
X("Apothecary",{});
X("Toxicology",{},{t:[["Toxic Trip",{}],["Mana Madness",{}],["Primrose Path",{}],["Dulled Desire",{}],["Bone Brittle",{}],["Anticoagulant Agent",{}],["Simulated Slumber",{}],["Numbed Nerves",{}],["Heavenway High",{}]]});
X("Shinobi No Jutsu",{ATT:-20,GRA:-20},{_from:"Physical Roll it’s being applied to."});   // its own heading, not the Toxicology table row
X("Talisman User",{},{inc:"Magic Null,One Spell Pony"});
X("Item Proficiency",{},{inc:"Refined Automatonic Pacification Equipment (R.A.P.E)",k:["Weapon User","Shield Bearer","Consumable Connoisseur","Explosive Crash","Medical Mending","Special Ammo","Clothing","Accessory","Ordinary","Supernatural","High Tech","Pacification Equipment","Something","Unique"].flatMap(c=>[["Proficient: "+c,{},1],["Skill Issue: "+c,{},1]]),note:"Up to three proficiencies, each paired with a Skill Issue."});
X("Armed & Dangerous",{});
X("Sharpshooter",{},{inc:"Vacuum Blast"});
X("Popularity Contest",{},{fl:{dice:"SP"}});
X("Style Is Substance",{},{c:[["Aesthetic Weight bonus (Max SP ×2)",{"SP*":2}],["Aesthetic Weight penalty (Max SP ½)",{"SP/":2}]]});
X("Habitual Defense",{});
X("Transformative Mech Suit",{},{req:"Cybernetics",inc:"Power Armor Upgrade",fl:{formFixed:1},t:[["Compact Mode",{OFF:10,EVA:10,ESC:10,STR:10,BPD:10,"WC*":2,"SD*":1.5}],["Full Mech Mode",{OFF:20,ESC:20,STR:20,EVA:-10,BPD:20,"SD*":2,"WC*":3,"HP*":2}]]});
X("Inked",{},{k:["Attack","Grapple","Lewd","Curse","Violate","Evasion","Escape","Struggle","Resistance"].map(r=>["Tattoo: +2 "+r,{[{"Attack":"ATT","Grapple":"GRA","Lewd":"LEW","Curse":"CUR","Violate":"VIO","Evasion":"EVA","Escape":"ESC","Struggle":"STR","Resistance":"RES"}[r]]:2,SEN:2,CORR:2},14]),note:"One tattoo per body part (14 locations). Each tattoo: +2 to its roll, +2 to all Sensitivity Rolls, +2 Corruption."});
X("Righteous",{},{inc:"Perfect Miasma Control",v:["Branded Blessings",0,14],f:{OFF:"-2*V",REACT:"-2*V"}});
X("Tainted",{},{inc:"Miasma Immunity",v:["Branded Curses",0,14],f:{CUR:"2*V"}});
X("Tool Conversion",{},{cp:60,t:[["Parasitization",{}],["Objectification",{}],["Robotification",{}]]});
X("Minion Recruitment",{});
X("Otherworldly Entity",{},{c:[["Entity summoned (rolls & damage ½, AP ½)",{"OFF/":2,"REACT/":2,"PD/":2,"SD/":2,"AP/":2}]]});
X("Faithful Companion",{});
X("Hard Worker",{TP:-1,"OFF*":2,"EVA*":2,"BAR*":2,"CHA*":2,"SHD*":2,"RES*":2},{inc:"Master Of None,Master of One,Special",fl:{tpRate:0.5}});
X("Master of One",{},{inc:"Master Of None,Reserved Spirit,Reckless Drive,Special,Hard Worker",t:["ATT","GRA","LEW","CUR","VIO","EVA","BAR","RES","SHD","CHA"].map(r=>[r+" static 100",{},{},[],[],{static100:r}])});
X("Early Sacrifice Exchange",{},{inc:"Multi-Tailed: Immediate,Multi-Armed"});
X("Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation",{},{inc:"Magic Null"});
X("The Art of War",{});
X("Dramatic Call",{});
