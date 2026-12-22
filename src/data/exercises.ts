export type ExerciseCategory =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "legs"
  | "back"
  | "glutes"
  | "abs"
  | "calves"
  | "forearms"
  | "neck"
  | "cardio"
  | "custom";

export interface ExerciseLibraryEntry {
  name: string;
  category: ExerciseCategory;
}

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  legs: "Legs",
  back: "Back",
  glutes: "Glutes",
  abs: "Abs",
  calves: "Calves",
  forearms: "Forearms",
  neck: "Neck",
  cardio: "Cardio",
  custom: "Custom",
};

export const MUSCLE_CATEGORIES: Exclude<ExerciseCategory, "custom">[] = [
  "chest",
  "shoulders",
  "biceps",
  "triceps",
  "legs",
  "back",
  "glutes",
  "abs",
  "calves",
  "forearms",
  "neck",
  "cardio",
];

// Existing KineticLog defaults are included so saved history/demo names stay categorized.
const RAW_LIBRARY: Record<Exclude<ExerciseCategory, "custom">, string[]> = {
  chest: [
    "Assisted Dip",
    "Band-Assisted Bench Press",
    "Bar Dip",
    "Bench Press",
    "Bench Press Against Band",
    "Board Press",
    "Cable Chest Press",
    "Clap Push-Up",
    "Close-Grip Bench Press",
    "Close-Grip Feet-Up Bench Press",
    "Cobra Push-Up",
    "Decline Bench Press",
    "Decline Push-Up",
    "Dip",
    "Dumbbell Chest Fly",
    "Dumbbell Chest Press",
    "Dumbbell Decline Chest Press",
    "Dumbbell Floor Press",
    "Dumbbell Pullover",
    "Feet-Up Bench Press",
    "Floor Press",
    "Incline Barbell Press",
    "Incline Bench Press",
    "Incline Dumbbell Press",
    "Incline Push-Up",
    "Kettlebell Floor Press",
    "Kneeling Incline Push-Up",
    "Kneeling Push-Up",
    "Machine Chest Fly",
    "Machine Chest Press",
    "Medicine Ball Chest Pass",
    "Pec Deck",
    "Pin Bench Press",
    "Plank to Push-Up",
    "Push-Up",
    "Push-Up Against Wall",
    "Push-Ups With Feet in Rings",
    "Resistance Band Chest Fly",
    "Ring Dip",
    "Seated Cable Chest Fly",
    "Smith Machine Bench Press",
    "Smith Machine Incline Bench Press",
    "Smith Machine Reverse Grip Bench Press",
    "Standing Cable Chest Fly",
    "Standing Resistance Band Chest Fly",
  ],
  shoulders: [
    "Arnold Press",
    "Band External Shoulder Rotation",
    "Band Internal Shoulder Rotation",
    "Band Pull-Apart",
    "Banded Face Pull",
    "Barbell Front Raise",
    "Barbell Rear Delt Row",
    "Barbell Upright Row",
    "Behind the Neck Press",
    "Cable External Shoulder Rotation",
    "Cable Front Raise",
    "Cable Internal Shoulder Rotation",
    "Cable Lateral Raise",
    "Cable Rear Delt Row",
    "Cuban Press",
    "Devils Press",
    "Dumbbell Front Raise",
    "Dumbbell Horizontal External Shoulder Rotation",
    "Dumbbell Horizontal Internal Shoulder Rotation",
    "Dumbbell Lateral Raise",
    "Dumbbell Rear Delt Row",
    "Dumbbell Shoulder Press",
    "Face Pull",
    "Front Hold",
    "Handstand Push-Up",
    "Jerk",
    "Kettlebell Halo",
    "Kettlebell Press",
    "Kettlebell Push Press",
    "Landmine Press",
    "Lying Dumbbell External Shoulder Rotation",
    "Lying Dumbbell Internal Shoulder Rotation",
    "Machine Lateral Raise",
    "Machine Shoulder Press",
    "Monkey Row",
    "One-Arm Landmine Press",
    "Overhead Press",
    "Plate Front Raise",
    "Poliquin Raise",
    "Power Jerk",
    "Push Press",
    "Resistance Band Lateral Raise",
    "Reverse Cable Flyes",
    "Reverse Dumbbell Flyes",
    "Reverse Dumbbell Flyes on Incline Bench",
    "Reverse Machine Fly",
    "Seated Barbell Overhead Press",
    "Seated Dumbbell Shoulder Press",
    "Seated Kettlebell Press",
    "Seated Smith Machine Shoulder Press",
    "Smith Machine Landmine Press",
    "Snatch Grip Behind the Neck Press",
    "Split Jerk",
    "Squat Jerk",
    "Turkish Get-Up",
    "Wall Walk",
    "Z Press",
  ],
  biceps: [
    "Barbell Curl",
    "Barbell Preacher Curl",
    "Bayesian Curl",
    "Bodyweight Curl",
    "Cable Crossover Bicep Curl",
    "Cable Curl With Bar",
    "Cable Curl With Rope",
    "Concentration Curl",
    "Drag Curl",
    "Dumbbell Curl",
    "Dumbbell Preacher Curl",
    "EZ Curl",
    "Hammer Curl",
    "Incline Dumbbell Curl",
    "Kettlebell Curl",
    "Lying Bicep Cable Curl on Bench",
    "Lying Bicep Cable Curl on Floor",
    "Machine Bicep Curl",
    "Overhead Cable Curl",
    "Resistance Band Curl",
    "Reverse Barbell Curl",
    "Reverse Dumbbell Curl",
    "Spider Curl",
    "Zottman Curl",
  ],
  triceps: [
    "Barbell Incline Triceps Extension",
    "Barbell Lying Triceps Extension",
    "Barbell Standing Triceps Extension",
    "Bench Dip",
    "Close-Grip Push-Up",
    "Crossbody Cable Triceps Extension",
    "Dumbbell Lying Triceps Extension",
    "Dumbbell Standing Triceps Extension",
    "EZ Bar Lying Triceps Extension",
    "Machine Overhead Triceps Extension",
    "Overhead Cable Triceps Extension (Lower Position)",
    "Overhead Cable Triceps Extension (Upper Position)",
    "Overhead Triceps Extension",
    "Smith Machine Skull Crushers",
    "Tate Press",
    "Tricep Bodyweight Extension",
    "Tricep Pushdown With Bar",
    "Tricep Pushdown With Rope",
    "Triceps Pushdown",
  ],
  legs: [
    "Air Squat",
    "Back Squat",
    "Banded Hip March",
    "Barbell Hack Squat",
    "Barbell Lunge",
    "Barbell Walking Lunge",
    "Belt Squat",
    "Body Weight Lunge",
    "Bodyweight Leg Curl",
    "Box Jump",
    "Box Squat",
    "Bulgarian Split Squat",
    "Cable Machine Hip Adduction",
    "Chair Squat",
    "Curtsy Lunge",
    "Depth Jump",
    "Dumbbell Lunge",
    "Dumbbell Squat",
    "Dumbbell Walking Lunge",
    "Front Squat",
    "Glute Ham Raise",
    "Goblet Squat",
    "Ground to Overhead",
    "Hack Squat Machine",
    "Half Air Squat",
    "Heel Walk",
    "Hip Adduction Against Band",
    "Hip Adduction Machine",
    "Jump Squat",
    "Jumping Lunge",
    "Kettlebell Front Squat",
    "Kettlebell Thrusters",
    "Kettlebell Tibialis Raise",
    "Landmine Hack Squat",
    "Landmine Squat",
    "Lateral Bound",
    "Leg Curl On Ball",
    "Leg Extension",
    "Leg Press",
    "Lying Leg Curl",
    "Nordic Hamstring Eccentric",
    "One-Legged Leg Extension",
    "One-Legged Lying Leg Curl",
    "One-Legged Seated Leg Curl",
    "Pause Squat",
    "Pendulum Squat",
    "Pin Squat",
    "Pistol Squat",
    "Poliquin Step-Up",
    "Prisoner Get Up",
    "Reverse Barbell Lunge",
    "Reverse Body Weight Lunge",
    "Reverse Dumbbell Lunge",
    "Reverse Nordic",
    "Romanian Deadlift",
    "Safety Bar Squat",
    "Seated Leg Curl",
    "Shallow Body Weight Lunge",
    "Side Lunges (Bodyweight)",
    "Sled Push",
    "Smith Machine Bulgarian Split Squat",
    "Smith Machine Front Squat",
    "Smith Machine Lunge",
    "Smith Machine Romanian Deadlift",
    "Smith Machine Squat",
    "Squat",
    "Standing Cable Leg Extension",
    "Standing Hip Flexor Raise",
    "Standing Leg Curl",
    "Step Up",
    "Sumo Squat",
    "Tibialis Band Pull",
    "Tibialis Raise",
    "Vertical Leg Press",
    "Zercher Squat",
    "Zombie Squat",
  ],
  back: [
    "Assisted Chin-Up",
    "Assisted Pull-Up",
    "Back Extension",
    "Banded Muscle-Up",
    "Barbell Row",
    "Barbell Shrug",
    "Block Clean",
    "Block Snatch",
    "Cable Close Grip Seated Row",
    "Cable Wide Grip Seated Row",
    "Chest to Bar",
    "Chest-Supported Dumbbell Row",
    "Chest-Supported Row",
    "Chin-Up",
    "Clean",
    "Clean and Jerk",
    "Close-Grip Chin-Up",
    "Close-Grip Lat Pulldown",
    "Deadlift",
    "Deficit Deadlift",
    "Dumbbell Deadlift",
    "Dumbbell Row",
    "Dumbbell Shrug",
    "Floor Back Extension",
    "Good Morning",
    "Gorilla Row",
    "Hang Clean",
    "Hang Power Clean",
    "Hang Power Snatch",
    "Hang Snatch",
    "Inverted Row",
    "Inverted Row with Underhand Grip",
    "Jefferson Curl",
    "Jumping Muscle-Up",
    "Kettlebell Clean",
    "Kettlebell Clean & Jerk",
    "Kettlebell Clean & Press",
    "Kettlebell Row",
    "Kettlebell Snatch",
    "Kettlebell Swing",
    "Kroc Row",
    "Lat Pulldown",
    "Lat Pulldown With Neutral Grip",
    "Lat Pulldown With Pronated Grip",
    "Lat Pulldown With Supinated Grip",
    "Machine Lat Pulldown",
    "Muscle-Up (Bar)",
    "Muscle-Up (Rings)",
    "Neutral Close-Grip Lat Pulldown",
    "One-Handed Cable Row",
    "One-Handed Kettlebell Swing",
    "One-Handed Lat Pulldown",
    "Pause Deadlift",
    "Pendlay Row",
    "Power Clean",
    "Power Snatch",
    "Pull-Up",
    "Pull-Up With a Neutral Grip",
    "Rack Pull",
    "Renegade Row",
    "Ring Pull-Up",
    "Ring Row",
    "Rope Pulldown",
    "Scap Pull-Up",
    "Seal Row",
    "Seated Machine Row",
    "Single Leg Deadlift with Kettlebell",
    "Smith Machine Deadlift",
    "Smith Machine One-Handed Row",
    "Snatch",
    "Snatch Grip Deadlift",
    "Stiff-Legged Deadlift",
    "Straight Arm Lat Pulldown",
    "Sumo Deadlift",
    "Superman Raise",
    "T-Bar Row",
    "Towel Row",
    "Trap Bar Deadlift With High Handles",
    "Trap Bar Deadlift With Low Handles",
    "Weighted Pull-Up",
  ],
  glutes: [
    "Banded Side Kicks",
    "Cable Glute Kickback",
    "Cable Machine Hip Abduction",
    "Cable Pull Through",
    "Clamshells",
    "Cossack Squat",
    "Death March with Dumbbells",
    "Donkey Kicks",
    "Dumbbell Frog Pumps",
    "Dumbbell Romanian Deadlift",
    "Fire Hydrants",
    "Frog Pumps",
    "Glute Bridge",
    "Hip Abduction Against Band",
    "Hip Abduction Machine",
    "Hip Thrust",
    "Hip Thrust Machine",
    "Hip Thrust With Band Around Knees",
    "Kettlebell Windmill",
    "Lateral Walk With Band",
    "Machine Glute Kickbacks",
    "One-Legged Glute Bridge",
    "One-Legged Hip Thrust",
    "Reverse Hyperextension",
    "Romanian Deadlift",
    "Single Leg Romanian Deadlift",
    "Smith Machine Hip Thrust",
    "Standing Glute Kickback in Machine",
    "Standing Glute Push Down",
    "Standing Hip Abduction Against Band",
    "Step Up",
  ],
  abs: [
    "Ball Slams",
    "Bicycle Crunch",
    "Cable Crunch",
    "Captain's Chair Knee Raise",
    "Captain's Chair Leg Raise",
    "Copenhagen Plank",
    "Core Twist",
    "Crunch",
    "Dead Bug",
    "Dead Bug With Dumbbells",
    "Dragon Flag",
    "Dumbbell Side Bend",
    "Dynamic Side Plank",
    "Hanging Knee Raise",
    "Hanging Leg Raise",
    "Hanging Sit-Up",
    "Hanging Windshield Wiper",
    "High to Low Wood Chop with Band",
    "High to Low Wood Chop with Cable",
    "Hollow Body Crunch",
    "Hollow Hold",
    "Horizontal Wood Chop with Band",
    "Horizontal Wood Chop with Cable",
    "Jackknife Sit-Up",
    "Kettlebell Plank Pull Through",
    "Kneeling Ab Wheel Roll-Out",
    "Kneeling Plank",
    "Kneeling Side Plank",
    "L-Sit",
    "Landmine Rotation",
    "Low to High Wood Chop with Band",
    "Low to High Wood Chop with Cable",
    "Lying Leg Raise",
    "Lying Windshield Wiper",
    "Lying Windshield Wiper with Bent Knees",
    "Machine Crunch",
    "Mountain Climbers",
    "Oblique Crunch",
    "Oblique Sit-Up",
    "Pallof Press",
    "Plank",
    "Plank with Leg Lifts",
    "Plank with Shoulder Taps",
    "Side Plank",
    "Sit-Up",
    "Weighted Plank",
  ],
  calves: [
    "Barbell Seated Calf Raise",
    "Barbell Standing Calf Raise",
    "Calf Raise",
    "Calf Raise in Leg Press",
    "Donkey Calf Raise",
    "Eccentric Heel Drop",
    "Heel Raise",
    "Seated Calf Raise",
    "Standing Calf Raise",
  ],
  forearms: [
    "Bar Hang",
    "Barbell Wrist Curl",
    "Barbell Wrist Curl Behind the Back",
    "Barbell Wrist Extension",
    "Dumbbell Wrist Curl",
    "Dumbbell Wrist Extension",
    "Farmers Walk",
    "Fat Bar Deadlift",
    "Gripper",
    "One-Handed Bar Hang",
    "Plate Pinch",
    "Plate Wrist Curl",
    "Towel Pull-Up",
    "Wrist Roller",
  ],
  neck: [
    "Lying Neck Curl",
    "Lying Neck Extension",
    "Prone Neck Bridge",
    "Supine Neck Bridge",
  ],
  cardio: [
    "Rowing Machine",
    "Stationary Bike",
  ],
};

function buildLibrary(): ExerciseLibraryEntry[] {
  const seen = new Set<string>();
  const out: ExerciseLibraryEntry[] = [];
  for (const category of MUSCLE_CATEGORIES) {
    for (const rawName of RAW_LIBRARY[category]) {
      const name = rawName.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      out.push({ name, category });
    }
  }
  return out;
}

export const EXERCISE_LIBRARY: ExerciseLibraryEntry[] = buildLibrary();

export const EXERCISE_LIBRARY_MAP = new Map<string, ExerciseLibraryEntry>(
  EXERCISE_LIBRARY.map((entry) => [entry.name.toLowerCase(), entry])
);

export type PickerCategory = "all" | "recent" | ExerciseCategory;

export interface ExercisePickerItem {
  name: string;
  tag: string;
  category: ExerciseCategory;
  isCustom: boolean;
}

export function filterExercisePickerItems(
  recentExercises: string[],
  customExercises: ExerciseLibraryEntry[],
  query: string,
  category: PickerCategory
): ExercisePickerItem[] {
  const byKey = new Map<string, ExercisePickerItem>();
  const customMap = new Map<string, ExerciseLibraryEntry>();
  for (const entry of customExercises) {
    const trimmed = entry.name.trim();
    if (!trimmed) continue;
    customMap.set(trimmed.toLowerCase(), { name: trimmed, category: entry.category });
  }
  const recentSet = new Set(
    recentExercises.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );

  for (const raw of recentExercises) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (byKey.has(key)) continue;
    const custom = customMap.get(key);
    const lib = EXERCISE_LIBRARY_MAP.get(key);
    byKey.set(key, {
      name: trimmed,
      tag: "Recent",
      category: custom?.category ?? lib?.category ?? "custom",
      isCustom: Boolean(custom),
    });
  }

  for (const entry of customMap.values()) {
    const key = entry.name.toLowerCase();
    if (byKey.has(key)) continue;
    byKey.set(key, {
      name: entry.name,
      tag: entry.category === "custom" ? "Custom" : `${EXERCISE_CATEGORY_LABELS[entry.category]} · Custom`,
      category: entry.category,
      isCustom: true,
    });
  }

  for (const entry of EXERCISE_LIBRARY) {
    const key = entry.name.toLowerCase();
    if (byKey.has(key)) continue;
    byKey.set(key, {
      name: entry.name,
      tag: EXERCISE_CATEGORY_LABELS[entry.category],
      category: entry.category,
      isCustom: false,
    });
  }

  const q = query.trim().toLowerCase();
  return Array.from(byKey.values()).filter((item) => {
    if (category === "recent" && !recentSet.has(item.name.toLowerCase())) return false;
    if (category === "custom" && !item.isCustom) return false;
    if (
      category !== "all" &&
      category !== "recent" &&
      category !== "custom" &&
      item.category !== category
    ) {
      return false;
    }
    if (q && !item.name.toLowerCase().includes(q)) return false;
    return true;
  });
}
