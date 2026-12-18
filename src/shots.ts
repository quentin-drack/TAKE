export const sets = ["Alps", "Desert", "Tokyo"];
export const shots = [
  ["Hero Orbit", "Orbit", "an arcing tracking shot around the car", 0],
  ["Dolly In", "Push in", "a smooth push towards the front of the car", 1],
  [
    "Street Chase",
    "Chase",
    "a low rear chase with the camera swinging sideways",
    2,
  ],
  ["Crane Up", "Rise", "a crane rising above the road", 0],
  ["Side Track", "Side view", "a lateral tracking shot passing the car", 1],
  [
    "Bird’s Eye",
    "Overhead",
    "an overhead tracking shot turning above the roof",
    2,
  ],
  [
    "Vertigo",
    "Dolly zoom",
    "a dolly zoom keeping the subject size constant",
    0,
  ],
  ["Fly By", "Flyover", "a drone overtaking the car from behind", 1],
  ["Low Rider", "Low angle", "a wheel-level tracking arc", 2],
  [
    "Wide Reveal",
    "Wide shot",
    "a sweeping aerial pull-back revealing the environment",
    0,
  ],
  [
    "Pillar Cut",
    "Pillar",
    "a continuous tracking shot behind a dark bridge column",
    0,
  ],
  [
    "Tunnel Cut",
    "Tunnel",
    "a low tracking shot through a short dark tunnel",
    1,
  ],
  ["Flash Cut", "Flash", "a rising orbit with a white flash transition", 2],
] as const;
export const ratios = ["16:9", "9:16", "1:1"];
export const defaults = {
  shot: 0,
  world: 0,
  end: 2,
  duration: 6,
  intensity: 75,
  ratio: 0,
  reverse: false,
  clay: false,
  cut: 50,
  speed: 1,
  name: "Alpine Run",
  color: 0,
  subject: 0,
};
export type Take = typeof defaults;
export function parse(raw: string): Take {
  const obj = JSON.parse(raw);
  if (!obj || !Number.isInteger(obj.shot)) throw Error("Invalid TAKE file");
  const s = { ...defaults };
  for (const [key, min, max] of [
    ["shot", 0, 12],
    ["world", 0, 2],
    ["end", 0, 2],
    ["duration", 3, 12],
    ["intensity", 10, 100],
    ["ratio", 0, 2],
    ["cut", 25, 75],
    ["speed", 0, 2],
    ["color", 0, 3],
    ["subject", 0, 2],
  ] as const) {
    let value = obj[key] ?? s[key];
    if (!Number.isInteger(value) || value < min || value > max)
      throw Error("Invalid parameter");
    s[key] = value;
  }
  if (s.end === s.world) s.end = (s.world + 1) % 3;
  s.name =
    String(obj.name || s.name)
      .trim()
      .slice(0, 40) || defaults.name;
  s.reverse = obj.reverse === true;
  s.clay = obj.clay === true;
  return s;
}
export const paints = ["#ff4515", "#f8f5e9", "#2daaff", "#e9ed40"];
export const rate = [0, 5, 12];
export function prompt(s: Take, part = 0) {
  const env = [
    "the Swiss Alps at golden hour, glacial lake and pine trees",
    "a sunlit desert highway with red rock mesas",
    "a neon skyline in Tokyo at blue hour",
  ];
  const trans = s.shot >= 10;
  const subject = [
    "vintage sports coupe",
    "helmeted explorer in a technical suit",
    "luxury fragrance bottle on a circular pedestal",
  ][s.subject];
  const name = ["the car", "the hiker", "the bottle"][s.subject];
  const move = (
    part
      ? ["continuous lateral tracking", "low tracking", "rising orbit"][
          s.shot - 10
        ]
      : shots[s.shot][2]
  )
    .replaceAll("the car", name)
    .replace("the roof", "the subject")
    .replace("wheel-level", "ground-level");
  const action =
    s.subject === 2
      ? "on display"
      : s.subject === 1
        ? ["standing still", "walking", "running"][s.speed]
        : ["parked", "cruising", "racing"][s.speed];
  const cut = ((s.cut * s.duration) / 100).toFixed(2);
  return (
    "Use the attached video as the guide for camera path, timing and framing. " +
    (s.clay ? "Replace all grey placeholder materials. " : "") +
    [
      "Photorealistic automotive commercial, ",
      "Photorealistic outdoor campaign, ",
      "Luxury product commercial, ",
    ][s.subject] +
    (part
      ? ((s.duration * (part === 1 ? s.cut : 100 - s.cut)) / 100 + 1).toFixed(2)
      : s.duration) +
    " seconds, " +
    ratios[s.ratio] +
    ". A " +
    ["vermilion", "pearl white", "blue", "yellow"][s.color] +
    " " +
    subject +
    " " +
    action +
    " on a road in " +
    env[part === 2 ? s.end : s.world] +
    ". Camera movement: " +
    move +
    (s.reverse ? " in reverse" : "") +
    ", " +
    s.intensity +
    "% camera travel." +
    (trans && !part
      ? " Switch seamlessly to " +
        env[s.end] +
        " at " +
        cut +
        "s, maintaining velocity and subject identity."
      : "") +
    " Realistic reflections, natural motion blur, 35mm film texture. No titles or logos."
  );
}
