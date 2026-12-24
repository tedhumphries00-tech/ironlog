// ===== Exercise library (from Ted's Exercise_Library_Selection.xlsx) =====
// [name, equipment, type(C/I), pattern]
const EX_RAW = [
["Barbell Bench Press","bb","C","hp"],["Dumbbell Bench Press","db","C","hp"],["Machine Chest Press","mc","C","hp"],["Smith Machine Bench Press","sm","C","hp"],["Hammer Strength Flat Press","pl","C","hp"],["Floor Press","bb","C","hp"],["Close-Grip Bench Press","bb","C","hp"],["Weighted Push-Up","bw","C","hp"],
["Incline Barbell Bench Press","bb","C","ip"],["Incline Dumbbell Press","db","C","ip"],["Incline Smith Machine Press","sm","C","ip"],["Incline Machine Press","mc","C","ip"],["Hammer Strength Incline Press","pl","C","ip"],["Low-Incline DB Press","db","C","ip"],
["Decline Barbell Bench Press","bb","C","dp"],["Decline Dumbbell Press","db","C","dp"],["Weighted Chest Dips","bw","C","dp"],["Assisted Dip Machine","mc","C","dp"],["Seated Dip Machine","mc","C","dp"],
["Pec Deck Fly","mc","I","fly"],["Cable Fly (Mid)","cb","I","fly"],["Low-to-High Cable Fly","cb","I","fly"],["High-to-Low Cable Fly","cb","I","fly"],["Flat Dumbbell Fly","db","I","fly"],["Incline Dumbbell Fly","db","I","fly"],["Single-Arm Cable Crossover","cb","I","fly"],["Svend Press","pl","I","fly"],
["Standing Overhead Press","bb","C","vp"],["Seated Barbell Press","bb","C","vp"],["Seated Dumbbell Shoulder Press","db","C","vp"],["Arnold Press","db","C","vp"],["Machine Shoulder Press","mc","C","vp"],["Smith Machine Shoulder Press","sm","C","vp"],["Landmine Press","bb","C","vp"],["Push Press","bb","C","vp"],
["Dumbbell Lateral Raise","db","I","lat"],["Cable Lateral Raise","cb","I","lat"],["Machine Lateral Raise","mc","I","lat"],["Leaning Single-Arm DB Lateral","db","I","lat"],["Seated Lateral Raise","db","I","lat"],["Cable Y-Raise","cb","I","lat"],["Upright Row (wide grip)","cb","C","lat"],
["Dumbbell Front Raise","db","I","fd"],["Cable Front Raise","cb","I","fd"],["Plate Front Raise","pl","I","fd"],["Barbell Front Raise","bb","I","fd"],
["Reverse Pec Deck","mc","I","rd"],["Cable Rear Delt Fly","cb","I","rd"],["Bent-Over DB Rear Delt Fly","db","I","rd"],["Face Pull","cb","I","rd"],["Chest-Supported Rear Delt Raise","db","I","rd"],["Rear Delt Row (wide, high elbow)","cb","C","rd"],
["Pull-Up","bw","C","vpl"],["Weighted Pull-Up","bw","C","vpl"],["Chin-Up","bw","C","vpl"],["Wide-Grip Lat Pulldown","cb","C","vpl"],["Close/Neutral-Grip Lat Pulldown","cb","C","vpl"],["Single-Arm Lat Pulldown","cb","C","vpl"],["Machine Pulldown (plate-loaded)","pl","C","vpl"],["Assisted Pull-Up Machine","mc","C","vpl"],
["Barbell Bent-Over Row","bb","C","row"],["Pendlay Row","bb","C","row"],["Single-Arm Dumbbell Row","db","C","row"],["Chest-Supported DB Row","db","C","row"],["Seated Cable Row","cb","C","row"],["T-Bar Row","pl","C","row"],["Chest-Supported T-Bar / Machine Row","mc","C","row"],["Seal Row","bb","C","row"],["Meadows Row","bb","C","row"],["Inverted Row","bw","C","row"],
["Straight-Arm Cable Pulldown","cb","I","lati"],["Dumbbell Pullover","db","I","lati"],["Machine Pullover","mc","I","lati"],["Single-Arm Cable Lat Prayer","cb","I","lati"],
["Barbell Shrug","bb","I","trap"],["Dumbbell Shrug","db","I","trap"],["Trap Bar Shrug","bb","I","trap"],["Smith Machine Shrug","sm","I","trap"],["Cable Shrug","cb","I","trap"],
["Conventional Deadlift","bb","C","hinge"],["Rack Pull","bb","C","hinge"],["Romanian Deadlift","bb","C","hinge"],["Back Extension (45deg)","bw","I","hinge"],["Good Morning","bb","C","hinge"],
["Barbell Curl","bb","I","bi"],["EZ-Bar Curl","ez","I","bi"],["Dumbbell Curl (alternating)","db","I","bi"],["Hammer Curl","db","I","bi"],["Incline Dumbbell Curl","db","I","bi"],["Preacher Curl","ez","I","bi"],["Cable Curl","cb","I","bi"],["Bayesian Cable Curl","cb","I","bi"],["Spider Curl","db","I","bi"],["Concentration Curl","db","I","bi"],["Machine Bicep Curl","mc","I","bi"],["Reverse-Grip Curl","ez","I","bi"],
["Rope Pushdown","cb","I","tri"],["Straight/V-Bar Pushdown","cb","I","tri"],["Overhead Cable Extension","cb","I","tri"],["Overhead DB Extension","db","I","tri"],["EZ-Bar Skull Crusher","ez","I","tri"],["DB Skull Crusher","db","I","tri"],["JM Press","bb","C","tri"],["Single-Arm Cable Pushdown","cb","I","tri"],["Tricep Dip Machine","mc","C","tri"],["Bench Dip","bw","C","tri"],["Dumbbell Kickback","db","I","tri"],
["Wrist Curl","db","I","fore"],["Reverse Wrist Curl","db","I","fore"],["Farmer's Carry","db","C","fore"],["Dead Hang","bw","I","fore"],["Plate Pinch","pl","I","fore"],
["Back Squat","bb","C","sq"],["Front Squat","bb","C","sq"],["Hack Squat","mc","C","sq"],["Leg Press","pl","C","sq"],["Smith Machine Squat","sm","C","sq"],["Goblet Squat","db","C","sq"],["Pendulum Squat","mc","C","sq"],["Belt Squat","mc","C","sq"],
["Bulgarian Split Squat","db","C","sl"],["Walking Lunge","db","C","sl"],["Reverse Lunge","db","C","sl"],["Step-Up","db","C","sl"],["Single-Leg Leg Press","pl","C","sl"],
["Leg Extension","mc","I","qi"],["Sissy Squat","bw","I","qi"],["Reverse Nordic","bw","I","qi"],
["Romanian Deadlift (legs dup)","bb","C","ham"],["Stiff-Leg Deadlift","bb","C","ham"],["Seated Leg Curl","mc","I","hamI"],["Lying Leg Curl","mc","I","hamI"],["Nordic Curl","bw","I","hamI"],["Single-Leg DB RDL","db","C","ham"],
["Barbell Hip Thrust","bb","C","glu"],["Machine Hip Thrust","mc","C","glu"],["Glute Bridge","bb","C","glu"],["Cable Pull-Through","cb","C","glu"],["Hip Abduction Machine","mc","I","glu"],["Cable Kickback","cb","I","glu"],
["Standing Calf Raise","mc","I","calf"],["Seated Calf Raise","mc","I","calf"],["Leg Press Calf Raise","pl","I","calf"],["Smith Machine Calf Raise","sm","I","calf"],["Hip Adduction Machine","mc","I","add"],
["Cable Crunch","cb","I","core"],["Machine Crunch","mc","I","core"],["Decline Sit-Up (weighted)","bw","I","core"],["Ab Wheel Rollout","bw","I","core"],["Crunch","bw","I","core"],
["Hanging Leg Raise","bw","I","core"],["Hanging Knee Raise","bw","I","core"],["Captain's Chair Leg Raise","bw","I","core"],["Reverse Crunch","bw","I","core"],["Toes-to-Bar","bw","I","core"],
["Pallof Press","cb","I","core"],["Cable Woodchopper","cb","I","core"],["Russian Twist (weighted)","pl","I","core"],["Side Plank","bw","I","core"],["Suitcase Carry","db","C","core"],["Landmine Rotation","bb","C","core"],
["Plank (weighted)","bw","I","core"],["Dead Bug","db","I","core"],["Hollow Body Hold","bw","I","core"],["Body Saw","bw","I","core"],
// --- v3 additions (glute focus) ids 166+ ---
["B-Stance Hip Thrust","bb","C","glu"],["Smith Machine Hip Thrust","sm","C","glu"],["Sumo Deadlift","bb","C","hinge"],["Glute-Bias Back Extension","bw","I","glu"],["Cable Hip Abduction","cb","I","glu"],["Sumo Goblet Squat","db","C","sq"],["Curtsy Lunge","db","C","sl"],["Frog Pump","db","I","glu"],["Kas Glute Bridge","bb","C","glu"],["Single-Leg Hip Thrust","bw","C","glu"],
// --- v4 additions (shoulder care) ids 176+ ---
["Cable External Rotation","cb","I","cuff"],["Side-Lying DB External Rotation","db","I","cuff"],["Band Pull-Apart","bw","I","cuff"],["Neutral-Grip DB Shoulder Press","db","C","vp"],["Lean-Away Cable Lateral Raise","cb","I","lat"]
];
// Ted: L=Love K=Like N=Neutral D=Dislike (order = spreadsheet EX001..EX165; additions default N)
const PREF = "LLNKDKKKKK"+"LNNNKKDDDK"+"LKKNNNNKKL"+"NNKKNLLNKK"+"KNDLNDKKKD"+"NKKKKKNKND"+"KKKKKNNNNN"+"KKNNNNNNNN"+"NKNNNKNKKK"+"LLNNNNKLKD"+"KNNLNKNNNK"+"NNNDNKNNNN"+"DNNNKKNNNN"+"KNNNDKNNNN"+"KNKLNKNKKN"+"NDNNNNNNNN"+"NNLNN";
// Ted starting data: id: [startWeight, startReps, [lo,hi], note, flags]
// flags: x = never programme (no kit / duplicate), w = avoid auto-pick (wrist), n = not done before - eligible as a NEW movement
const START = {
1:[85,6,[5,8],""],2:[34,6,[5,8],""],3:[null,null,null,"Set from other press weights / log first session"],4:[null,null,null,"Set from other press weights / log first session"],
7:[75,5,[3,5],"Top weight ~75 kg, mainly 5 reps"],8:[20,5,[5,8],"+20 kg added load"],9:[60,8,[5,8],""],10:[30,8,[5,8],"28-32 kg per DB"],
17:[null,null,null,"Doesn't do dips","x"],18:[null,null,null,"","x"],19:[null,null,null,"","x"],
28:[50,5,[5,8],"3x5. Target 60 kg"],30:[32,5,[5,8],"Per DB"],34:[35,5,[5,8],"Alternating sides"],35:[null,null,null,"Unfamiliar","n"],
36:[8,12,[12,15],"Shoulder care: thumbs neutral/up, ~30deg forward (scapular plane)"],41:[12,12,[12,15],"Rope attachment"],44:[6,12,[12,15],"Estimate (~half Y-raise)"],
47:[null,null,null,"No machine at gym","x"],48:[5,8,[8,12],""],49:[12,8,[8,12],""],
53:[0,5,[8,12],"Currently 5-8, target 8-12"],54:[10,3,[3,5],"+10 kg added"],55:[0,5,[8,12],"Weak point: target 8-12"],
56:[65,8,[8,12],""],57:[50,null,[8,12],"Estimate"],58:[28,8,[8,12],""],59:[null,null,null,"Doesn't do","n"],
61:[60,8,[5,8],"Needs heavier load"],62:[60,8,[5,8],""],63:[32,8,[5,8],"Min 30 kg"],65:[null,null,null,"Maxes out stack","w"],66:[null,null,null,"No T-bar at gym","x"],
71:[10,8,[8,12],""],72:[32,8,[8,12],""],75:[null,null,null,"Doesn't do shrugs","n"],76:[null,null,null,"","n"],77:[null,null,null,"","n"],78:[null,null,null,"","n"],79:[null,null,null,"","n"],
80:[100,8,[5,8],"Rebuild from 100x8. Target 140x5"],81:[null,null,null,"Unfamiliar","n"],82:[130,8,[5,8],""],
85:[20,null,null,"Awkward on wrists - prefer EZ","w"],86:[25,10,[12,15],"Aim for 12+"],87:[12,8,[8,12],""],88:[16,8,[8,12],""],89:[10,12,[10,12],""],
92:[5,15,[12,15],""],97:[22,8,[8,12],""],98:[30,8,[8,12],""],99:[12,8,[8,12],""],101:[25,8,[8,12],""],102:[null,null,null,"Doesn't do","n"],
104:[6,12,[12,15],""],106:[0,15,[12,15],""],110:[40,null,null,"1 length x 3 sets"],
113:[80,5,[5,8],""],116:[200,5,[5,8],""],125:[60,12,[12,15],""],129:[null,null,null,"Duplicate of Romanian Deadlift","x"],131:[55,12,[12,15],""],
146:[20,12,[8,12],"Starting estimate"],149:[0,8,[8,12],""],163:[20,10,[12,15],""]
};
// Second profile: favourite (L) exercises for a glute-focused hourglass plan; everything else K. Kit exclusions shared (same gym assumed).
const P2_LOVE = [135,136,139,140,166,167,170,82,121,36,37,56,30];
const P2_EXCLUDE = [47,66,129];
const PATTERN_MUSCLE = {hp:"Chest",ip:"Chest",dp:"Chest",fly:"Chest",vp:"Front delts",lat:"Side delts",fd:"Front delts",rd:"Rear delts",vpl:"Back (lats)",row:"Back (upper)",lati:"Back (lats)",trap:"Traps",hinge:"Hamstrings/Glutes",bi:"Biceps",tri:"Triceps",fore:"Forearms",sq:"Quads",sl:"Quads/Glutes",qi:"Quads",ham:"Hamstrings",hamI:"Hamstrings",glu:"Glutes",calf:"Calves",add:"Adductors",core:"Abs/Core",cuff:"Rotator cuff"};
const EQUIP_NAME = {bb:"Barbell",db:"Dumbbell",mc:"Machine",cb:"Cable",sm:"Smith",pl:"Plate-loaded",bw:"Bodyweight",ez:"EZ bar"};
// ---- Shoulder care ----
const CUFF_RISK=[35,41,42,43,46,17];                   // push press, Y-raise, upright row, front raises, dips - deprioritised (not removed)
const CUFF_FRIENDLY=[3,12,13,14,32,34,37,38,179,180];  // machine / neutral-grip / landmine / low-incline pressing, cable & machine laterals
// Rotator-cuff load per movement pattern: [L = load on the cuff, S = how much it suffers if the cuff is already tired].
// Used to order each session so heavy shoulder work is spread out (orderItems in engine.js).
const SHOULDER_LOAD={hp:[2,0.8],ip:[2.5,1],dp:[2.5,1],vp:[3,1.2],fly:[1.5,0.6],lat:[2,1.5],fd:[2,1.2],rd:[1,0.3],vpl:[1.5,0.5],row:[1,0.3],lati:[1,0.4],
  trap:[0.8,0.2],tri:[0.4,0.1],bi:[0.3,0.1],cuff:[0.5,0],hinge:[0.4,0],fore:[0.3,0],core:[0.2,0]};
const OVERHEAD_TRI=[99,100,101,102,103];  // overhead / skull-crusher triceps load the shoulder more than pushdowns
const SHOULDER_CUES={
 lat:"Shoulder care: lead with the elbows, thumbs neutral or slightly up (no pinkie-up 'pouring'), raise ~30deg in front of the body (scapular plane), stop around shoulder height, 2-3 s lowering. Stop if it pinches.",
 vp:"Shoulder care: neutral grip (palms facing) where possible, elbows slightly in front of the bar/DBs, don't grind into pain at the top.",
 hp:"Shoulder care: elbows ~45deg (not flared), shoulder blades back and down; switch to neutral-grip DBs if it niggles.",
 ip:"Shoulder care: elbows ~45deg, shoulder blades pinned; neutral-grip DBs if it niggles.",
 fly:"Shoulder care: soft elbows, don't stretch the arms behind the chest line.",
 cuff:"Prehab - keep it light. Elbow pinned to your side (towel under it), slow 2-3 s each way, no pain.",
 tri:"Shoulder care: if overhead extensions irritate, use pushdowns instead."};
