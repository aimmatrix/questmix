// QuestMix Demo Data — Simulated state for hackathon prototype
// Design: "Gamified Social OS" — Neo-Arcade Minimalism with Zymix green accents

export type QuestTier = "bronze" | "silver" | "gold" | "legendary";

export interface Quest {
  id: string;
  title: string;
  description: string;
  category: string;
  tier: QuestTier;
  points: number;
  location?: string;
  timeLimit?: string;
  proof: "photo" | "checkin" | "video" | "group_photo";
  status: "available" | "active" | "completed" | "expired";
  completedBy?: string[];
  icon: string;
  /** Optional hero photo (Unsplash). Pages may render this instead of the emoji icon. */
  image?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  avatar: string;
  score: number;
  questsCompleted: number;
  /** @handle shown under names in Zymix UI (optional, backward-compatible). */
  handle?: string;
  /** Category ids this person is into (optional). */
  interests?: string[];
}

export interface Team {
  id: string;
  name: string;
  members: TeamMember[];
  totalScore: number;
  rank: number;
  streak: number;
}

export interface CommunityPost {
  id: string;
  author: TeamMember;
  questTitle: string;
  image: string;
  caption: string;
  likes: number;
  comments: number;
  timestamp: string;
  tier: QuestTier;
  postType?: "quest_completion" | "regular";
}

export const TIER_CONFIG: Record<QuestTier, { label: string; color: string; bg: string; points: string }> = {
  bronze: { label: "Bronze", color: "#CD7F32", bg: "#FEF3C7", points: "10-25" },
  silver: { label: "Silver", color: "#6B7280", bg: "#F3F4F6", points: "30-50" },
  gold: { label: "Gold", color: "#F59E0B", bg: "#FEF3C7", points: "60-100" },
  legendary: { label: "Legendary", color: "#8B5CF6", bg: "#EDE9FE", points: "150-300" },
};

export const CATEGORIES = [
  { id: "football", name: "Football", icon: "⚽", color: "#22C55E" },
  { id: "food", name: "Food & Drink", icon: "🍔", color: "#F59E0B" },
  { id: "explore", name: "Explore London", icon: "🗺️", color: "#3B82F6" },
  { id: "fitness", name: "Fitness", icon: "💪", color: "#EF4444" },
  { id: "creative", name: "Creative", icon: "🎨", color: "#8B5CF6" },
  { id: "social", name: "Social", icon: "🤝", color: "#EC4899" },
  { id: "karting", name: "Go Karting", icon: "🏎️", color: "#F97316" },
  { id: "music", name: "Music", icon: "🎵", color: "#06B6D4" },
];

export const MOCK_QUESTS: Quest[] = [
  {
    id: "q1",
    title: "Wembley Selfie",
    image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=600",
    description: "Take a group photo in front of Wembley Stadium's iconic arch. Bonus points if you can see the arch clearly!",
    category: "football",
    tier: "silver",
    points: 40,
    location: "Wembley Stadium, London",
    timeLimit: "Today",
    proof: "group_photo",
    status: "available",
    icon: "⚽",
  },
  {
    id: "q2",
    title: "Camden Culinary Quest",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600",
    description: "Try a dish from a cuisine you've never had before at Camden Market. Post a photo of the food with the stall name visible.",
    category: "food",
    tier: "bronze",
    points: 20,
    location: "Camden Market, London",
    timeLimit: "Today",
    proof: "photo",
    status: "available",
    icon: "🍔",
  },
  {
    id: "q3",
    title: "Tower Bridge Crossing",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600",
    description: "Walk across Tower Bridge and capture the moment the bridge opens (or a creative angle showing both towers).",
    category: "explore",
    tier: "gold",
    points: 75,
    location: "Tower Bridge, London",
    timeLimit: "48 hours",
    proof: "photo",
    status: "available",
    icon: "🗺️",
  },
  {
    id: "q4",
    title: "Hyde Park Sprint",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600",
    description: "Complete a 2km run in Hyde Park. Screenshot your fitness tracker showing distance and time.",
    category: "fitness",
    tier: "silver",
    points: 35,
    location: "Hyde Park, London",
    timeLimit: "Today",
    proof: "photo",
    status: "active",
    icon: "💪",
  },
  {
    id: "q5",
    title: "Street Art Safari",
    image: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600",
    description: "Find and photograph 3 different pieces of street art in Shoreditch. Post them as a collage.",
    category: "creative",
    tier: "gold",
    points: 60,
    location: "Shoreditch, London",
    timeLimit: "48 hours",
    proof: "photo",
    status: "available",
    icon: "🎨",
  },
  {
    id: "q6",
    title: "Karting King",
    image: "https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600",
    description: "Book a go-karting session and set the fastest lap time in your group. Post the timing sheet as proof!",
    category: "karting",
    tier: "legendary",
    points: 200,
    location: "TeamSport Karting, London",
    timeLimit: "This week",
    proof: "photo",
    status: "available",
    icon: "🏎️",
  },
  {
    id: "q7",
    title: "10 Overtakes Challenge",
    image: "https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600",
    description: "During a karting session, make at least 10 overtakes in a single race. Get a friend to verify!",
    category: "karting",
    tier: "gold",
    points: 80,
    location: "Any London karting venue",
    timeLimit: "This week",
    proof: "video",
    status: "available",
    icon: "🏎️",
  },
  {
    id: "q8",
    title: "Back to Front",
    image: "https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600",
    description: "Start from the back of the grid and finish in the top 5. Screenshot or photo of final standings required.",
    category: "karting",
    tier: "legendary",
    points: 150,
    location: "Any London karting venue",
    timeLimit: "This week",
    proof: "photo",
    status: "available",
    icon: "🏎️",
  },
  {
    id: "q9",
    title: "Stranger Connection",
    image: "https://images.unsplash.com/photo-1538511059992-9a3f8d22b8d3?w=600",
    description: "Have a genuine 5-minute conversation with someone new. Take a photo together (with permission) and share one thing you learned.",
    category: "social",
    tier: "gold",
    points: 65,
    location: "Anywhere in London",
    proof: "photo",
    status: "available",
    icon: "🤝",
  },
  {
    id: "q10",
    title: "Busker Appreciation",
    image: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=600",
    description: "Find a street musician, listen to a full song, and post a short video clip. Tag the location!",
    category: "music",
    tier: "bronze",
    points: 15,
    location: "Any London tube station or street",
    proof: "video",
    status: "completed",
    completedBy: ["u1", "u3"],
    icon: "🎵",
  },
  // AI-generated quests (shown via QuestGenerator)
  {
    id: "ai1",
    title: "Emirates Stadium Pilgrimage",
    image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=600",
    description: "Visit the Emirates Stadium and take a photo with the iconic Thierry Henry statue. Bonus: wear your team colors!",
    category: "football",
    tier: "gold",
    points: 70,
    location: "Emirates Stadium, London",
    timeLimit: "Today",
    proof: "photo",
    status: "available",
    icon: "⚽",
  },
  {
    id: "ai2",
    title: "Borough Market Taste Test",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600",
    description: "Sample 3 different street food stalls at Borough Market and rate each one. Post your top pick with a review!",
    category: "food",
    tier: "silver",
    points: 45,
    location: "Borough Market, London",
    timeLimit: "Today",
    proof: "photo",
    status: "available",
    icon: "🍔",
  },
  {
    id: "ai3",
    title: "Pole Position Sprint",
    image: "https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600",
    description: "At your next karting session, qualify on pole position. Screenshot the qualifying results as proof!",
    category: "karting",
    tier: "legendary",
    points: 180,
    location: "TeamSport Karting, London",
    timeLimit: "This week",
    proof: "photo",
    status: "available",
    icon: "🏎️",
  },
];

export const MOCK_USERS: TeamMember[] = [
  { id: "u1", name: "ammad_k", handle: "@ammad_k", avatar: "🧑‍💻", score: 285, questsCompleted: 7, interests: ["football", "food", "explore"] },
  { id: "u2", name: "priya.creates", handle: "@priya.creates", avatar: "👩‍🎨", score: 340, questsCompleted: 9, interests: ["creative", "food"] },
  { id: "u3", name: "marcusldn", handle: "@marcusldn", avatar: "🧑‍🏫", score: 195, questsCompleted: 5, interests: ["explore", "music"] },
  { id: "u4", name: "zara_vibes", handle: "@zara_vibes", avatar: "👩‍🔬", score: 420, questsCompleted: 11, interests: ["fitness", "creative"] },
  { id: "u5", name: "kai.runs", handle: "@kai.runs", avatar: "🧑‍🎤", score: 155, questsCompleted: 4, interests: ["music", "fitness"] },
  { id: "u6", name: "jess.explores", handle: "@jess.explores", avatar: "👩‍💼", score: 310, questsCompleted: 8, interests: ["explore", "social"] },
  { id: "u7", name: "leoxbeats", handle: "@leoxbeats", avatar: "🧑‍🚀", score: 260, questsCompleted: 6, interests: ["music", "karting"] },
  { id: "u8", name: "sofiaeats", handle: "@sofiaeats", avatar: "👩‍🍳", score: 175, questsCompleted: 4, interests: ["food", "social"] },
];

export const MOCK_TEAMS: Team[] = [
  {
    id: "t1",
    name: "London Legends",
    members: [MOCK_USERS[0], MOCK_USERS[1], MOCK_USERS[3], MOCK_USERS[5]],
    totalScore: 1240,
    rank: 1,
    streak: 5,
  },
  {
    id: "t2",
    name: "UCL Squad",
    members: [MOCK_USERS[2], MOCK_USERS[4], MOCK_USERS[6]],
    totalScore: 980,
    rank: 2,
    streak: 3,
  },
  {
    id: "t3",
    name: "Karting Crew",
    members: [MOCK_USERS[6], MOCK_USERS[4], MOCK_USERS[0]],
    totalScore: 870,
    rank: 3,
    streak: 2,
  },
  {
    id: "t4",
    name: "Foodie Fam",
    members: [MOCK_USERS[1], MOCK_USERS[7], MOCK_USERS[5]],
    totalScore: 760,
    rank: 4,
    streak: 4,
  },
];

export const MOCK_POSTS: CommunityPost[] = [
  {
    id: "mock-post-p1",
    author: MOCK_USERS[1],
    questTitle: "Wembley Selfie",
    image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=400&h=300&fit=crop",
    caption: "Made it to Wembley with the squad! That arch is massive 🏟️⚽",
    likes: 12,
    comments: 3,
    timestamp: "2h ago",
    tier: "silver",
    postType: "quest_completion",
  },
  {
    id: "p2",
    author: MOCK_USERS[3],
    questTitle: "Street Art Safari",
    image: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600",
    caption: "Shoreditch never disappoints! Found some incredible murals today 🎨",
    likes: 24,
    comments: 7,
    timestamp: "4h ago",
    tier: "gold",
    postType: "quest_completion",
  },
  {
    id: "p3",
    author: MOCK_USERS[6],
    questTitle: "Camden Culinary Quest",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=300&fit=crop",
    caption: "First time trying Ethiopian food — absolutely incredible! 🔥",
    likes: 8,
    comments: 2,
    timestamp: "6h ago",
    tier: "bronze",
    postType: "quest_completion",
  },
  {
    id: "p4",
    author: MOCK_USERS[4],
    questTitle: "Daily update",
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&h=300&fit=crop",
    caption: "Slow coffee, sunny walk, and somehow still caught the 38 on time.",
    likes: 15,
    comments: 4,
    timestamp: "8h ago",
    tier: "bronze",
    postType: "regular",
  },
];

// Current user (for demo)
export const CURRENT_USER = MOCK_USERS[0];
export const CURRENT_TEAM = MOCK_TEAMS[0];

// ===========================================================================
// Communities (open, interest-based) — used by Home / CommunityView
// ===========================================================================
export interface Community {
  id: string;
  name: string;
  emoji: string;
  tags: string[];
  memberCount: number;
  activeQuests: number;
  description: string;
}

export const MOCK_COMMUNITIES: Community[] = [
  { id: "com1", name: "London Explorers", emoji: "🗺️", tags: ["explore", "social"], memberCount: 1240, activeQuests: 8, description: "Discovering hidden corners of the city, one quest at a time." },
  { id: "com2", name: "Fitness Freaks", emoji: "💪", tags: ["fitness"], memberCount: 860, activeQuests: 5, description: "Run clubs, park workouts and step challenges across London." },
  { id: "com3", name: "Music Heads", emoji: "🎵", tags: ["music"], memberCount: 2100, activeQuests: 6, description: "Gig hopping, busker hunts and vinyl digs." },
  { id: "com4", name: "Tech Builders", emoji: "💻", tags: ["creative", "social"], memberCount: 540, activeQuests: 4, description: "Hackathons, demo nights and build-in-public crews." },
];

// ===========================================================================
// Activity suggestions — AI-surfaced things to do (group chat Activity flow)
// ===========================================================================
export interface ActivityDetails {
  title: string;
  venue: string;
  /** Display date/time, e.g. "Saturday, June 14 · 3:00 PM". */
  date: string;
  /** Per-person price in GBP (0 = free / unknown for wildcard). */
  price: number;
  image: string;
  bookingUrl: string;
}

export interface Activity extends ActivityDetails {
  id: string;
  /** 0–100 group match score. */
  matchScore: number;
  category: string;
  /** Wildcard only: the real activity revealed after the mystery animation. */
  revealedActivity?: ActivityDetails;
}

export const MOCK_ACTIVITIES: Activity[] = [
  {
    id: "act1",
    title: "Go Karting Championship",
    venue: "TeamSport Karting, Bermondsey",
    date: "Saturday, June 14 · 3:00 PM",
    price: 25,
    matchScore: 92,
    image: "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=600&h=400&fit=crop",
    bookingUrl: "https://www.eventbrite.co.uk/e/go-karting",
    category: "adventure",
  },
  {
    id: "act2",
    title: "Borough Market Food Tour",
    venue: "Borough Market, London Bridge",
    date: "Saturday, June 14 · 12:00 PM",
    price: 15,
    matchScore: 87,
    image: "https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=600&h=400&fit=crop",
    bookingUrl: "https://www.eventbrite.co.uk/e/food-tour",
    category: "food",
  },
  {
    id: "act3",
    title: "Escape Room: The Heist",
    venue: "Escape Hunt, Oxford Street",
    date: "Saturday, June 14 · 5:00 PM",
    price: 30,
    matchScore: 78,
    image: "https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?w=600&h=400&fit=crop",
    bookingUrl: "https://www.eventbrite.co.uk/e/escape-room",
    category: "games",
  },
  {
    id: "wildcard",
    title: "???",
    venue: "Mystery Location",
    date: "Saturday, June 14 · Time TBD",
    price: 0,
    matchScore: 100,
    image: "",
    bookingUrl: "",
    category: "wildcard",
    revealedActivity: {
      title: "Rooftop Cinema: Top Gun Maverick",
      venue: "Rooftop Film Club, Peckham",
      date: "Saturday, June 14 · 8:30 PM",
      price: 20,
      image: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600",
      bookingUrl: "https://www.rooftopfilmclub.com/peckham",
    },
  },
];

// Members of the "London Legends" group chat (URL avatars for the activity flow).
export interface GroupMember {
  id: string;
  name: string;
  avatar: string;
  handle: string;
}

export const MOCK_GROUP_MEMBERS: GroupMember[] = [
  { id: "u1", name: "Ammad", avatar: "https://i.pravatar.cc/100?u=ammad", handle: "@ammad_k" },
  { id: "u2", name: "Zara", avatar: "https://i.pravatar.cc/100?u=zara", handle: "@zara_vibes" },
  { id: "u3", name: "Marcus", avatar: "https://i.pravatar.cc/100?u=marcus", handle: "@marcusldn" },
  { id: "u4", name: "Priya", avatar: "https://i.pravatar.cc/100?u=priya", handle: "@priya.creates" },
];

// ===========================================================================
// Group challenges (Challenge page, repurposed Teams.tsx)
// ===========================================================================
export type ChallengeStatus = "pending" | "active" | "completed";

export interface ChallengeGroup {
  id: string;
  name: string;
  avatar: string;
  memberCount: number;
  wins: number;
  losses: number;
  skillLevel: string;
}

export interface Challenge {
  id: string;
  challenger: ChallengeGroup;
  opponent: ChallengeGroup;
  status: ChallengeStatus;
  challengerScore: number;
  opponentScore: number;
  questTitle: string;
  timeRemaining?: string;
  /** Set on completed challenges (from the challenger's perspective). */
  result?: "win" | "loss";
}

export const MY_CHALLENGE_GROUP: ChallengeGroup = {
  id: "t1", name: "London Legends", avatar: "🏆", memberCount: 4, wins: 12, losses: 3, skillLevel: "Gold III",
};

export const MOCK_OPPONENTS: ChallengeGroup[] = [
  { id: "o1", name: "Shoreditch Squad", avatar: "🔥", memberCount: 4, wins: 9, losses: 5, skillLevel: "Gold II" },
  { id: "o2", name: "Camden Crew", avatar: "⚡", memberCount: 3, wins: 14, losses: 2, skillLevel: "Platinum I" },
];

export const MOCK_CHALLENGES: Challenge[] = [
  { id: "ch1", challenger: MY_CHALLENGE_GROUP, opponent: MOCK_OPPONENTS[0], status: "active", challengerScore: 240, opponentScore: 180, questTitle: "Weekend Quest Sprint", timeRemaining: "1d 4h" },
  { id: "ch2", challenger: MY_CHALLENGE_GROUP, opponent: MOCK_OPPONENTS[1], status: "active", challengerScore: 90, opponentScore: 120, questTitle: "Karting Showdown", timeRemaining: "6h 12m" },
  { id: "ch3", challenger: MY_CHALLENGE_GROUP, opponent: { id: "o3", name: "UCL Squad", avatar: "🎓", memberCount: 5, wins: 7, losses: 6, skillLevel: "Silver I" }, status: "pending", challengerScore: 0, opponentScore: 0, questTitle: "Food Crawl Faceoff" },
];

export const MOCK_CHALLENGE_HISTORY: Challenge[] = [
  { id: "h1", challenger: MY_CHALLENGE_GROUP, opponent: { id: "o4", name: "Hackney Heroes", avatar: "💥", memberCount: 4, wins: 8, losses: 8, skillLevel: "Gold I" }, status: "completed", challengerScore: 310, opponentScore: 260, questTitle: "Street Art Safari", result: "win" },
  { id: "h2", challenger: MY_CHALLENGE_GROUP, opponent: MOCK_OPPONENTS[1], status: "completed", challengerScore: 150, opponentScore: 220, questTitle: "Fitness Frenzy", result: "loss" },
  { id: "h3", challenger: MY_CHALLENGE_GROUP, opponent: MOCK_OPPONENTS[0], status: "completed", challengerScore: 400, opponentScore: 280, questTitle: "Explorer Marathon", result: "win" },
];

// ===========================================================================
// Shared group calendar (Calendar page)
// ===========================================================================
export type SlotStatus = "free" | "busy" | "tentative";

export interface CalendarSlot {
  /** e.g. "Morning", "Afternoon", "Evening". */
  time: string;
  status: SlotStatus;
  label?: string;
}

export interface CalendarDay {
  day: string;   // "Mon"
  date: string;  // "9 Jun"
  /** How many group members are free this day (out of the squad). */
  freeCount: number;
  slots: CalendarSlot[];
}

export const MOCK_CALENDAR_EVENTS: CalendarDay[] = [
  { day: "Mon", date: "9 Jun", freeCount: 1, slots: [ { time: "Morning", status: "busy", label: "Work / Uni" }, { time: "Afternoon", status: "busy", label: "Lectures" }, { time: "Evening", status: "tentative", label: "Maybe gym" } ] },
  { day: "Tue", date: "10 Jun", freeCount: 2, slots: [ { time: "Morning", status: "busy" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "free" } ] },
  { day: "Wed", date: "11 Jun", freeCount: 1, slots: [ { time: "Morning", status: "busy" }, { time: "Afternoon", status: "busy", label: "Deadlines" }, { time: "Evening", status: "tentative" } ] },
  { day: "Thu", date: "12 Jun", freeCount: 2, slots: [ { time: "Morning", status: "free" }, { time: "Afternoon", status: "busy" }, { time: "Evening", status: "free" } ] },
  { day: "Fri", date: "13 Jun", freeCount: 3, slots: [ { time: "Morning", status: "busy" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "free", label: "Night out?" } ] },
  { day: "Sat", date: "14 Jun", freeCount: 4, slots: [ { time: "Morning", status: "free" }, { time: "Afternoon", status: "free", label: "Everyone free!" }, { time: "Evening", status: "free" } ] },
  { day: "Sun", date: "15 Jun", freeCount: 3, slots: [ { time: "Morning", status: "tentative" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "busy", label: "Family" } ] },
];

export const CALENDAR_AI_SUGGESTION = {
  text: "Everyone's free Saturday 2–6pm! 🎉",
  day: "Sat",
  window: "2:00pm – 6:00pm",
};

// ===========================================================================
// Live quest session (LiveQuestMode page)
// ===========================================================================
export type LiveQuestStatus = "available" | "in_progress" | "completed";

export interface LiveParticipant {
  id: string;
  name: string;
  avatar: string;
  score: number;
}

export interface LiveQuestItem {
  id: string;
  title: string;
  points: number;
  status: LiveQuestStatus;
  icon: string;
  /** Name of the participant who completed it, when status === "completed". */
  completedBy?: string;
}

export interface LiveQuestSession {
  id: string;
  name: string;
  participants: LiveParticipant[];
  quests: LiveQuestItem[];
}

export const MOCK_LIVE_QUEST_SESSION: LiveQuestSession = {
  id: "live1",
  name: "London Legends · Saturday Sprint",
  participants: [
    { id: "u4", name: "zara_vibes", avatar: "👩‍🔬", score: 180 },
    { id: "u1", name: "ammad_k", avatar: "🧑‍💻", score: 120 },
    { id: "u2", name: "priya.creates", avatar: "👩‍🎨", score: 90 },
    { id: "u3", name: "marcusldn", avatar: "🧑‍🏫", score: 60 },
  ],
  quests: [
    { id: "lq1", title: "Wembley Selfie", points: 50, status: "completed", icon: "⚽", completedBy: "zara_vibes" },
    { id: "lq2", title: "Camden Culinary Quest", points: 20, status: "in_progress", icon: "🍔" },
    { id: "lq3", title: "Tower Bridge Crossing", points: 75, status: "available", icon: "🗺️" },
    { id: "lq4", title: "Street Art Safari", points: 60, status: "available", icon: "🎨" },
    { id: "lq5", title: "Busker Appreciation", points: 15, status: "available", icon: "🎵" },
  ],
};

// ===========================================================================
// Zymix Mini Apps & Mini Games (Discover screen — Entertainment-Mini angle)
// ===========================================================================
export interface MiniApp {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
}

export interface MiniGame {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
}

export const MINI_APPS: MiniApp[] = [
  { id: "tarot-it", name: "Tarot It", emoji: "🔮", tagline: "Pull a card, read your vibe" },
  { id: "eva-diamonds", name: "Eva Diamonds", emoji: "💎", tagline: "Stack gems, flex daily" },
  { id: "divine-time", name: "Divine Time", emoji: "🌙", tagline: "Your horoscope, fr fr" },
  { id: "treasure-hunt", name: "Treasure Hunt", emoji: "🗺️", tagline: "Find loot, win rewards" },
  { id: "news", name: "News", emoji: "📰", tagline: "Stay in the loop, no cap" },
  { id: "point-mall", name: "Point Mall", emoji: "🏪", tagline: "Spend points, cop drip" },
];

export const MINI_GAMES: MiniGame[] = [
  { id: "match-my-sheep", name: "Match My Sheep", emoji: "🐑", tagline: "Match 3, no stress" },
  { id: "sort-water-fix", name: "Sort Water Fix", emoji: "🧪", tagline: "Pour till it's perfect" },
  { id: "falling-block", name: "Falling Block", emoji: "🧱", tagline: "Stack it, clear it" },
  { id: "zyblock", name: "ZYBlock", emoji: "🟫", tagline: "Block puzzle, big brain" },
  { id: "jelly-smash", name: "Jelly Smash", emoji: "🍬", tagline: "Smash sweets, get hooked" },
  { id: "fish-rescue", name: "Fish Rescue", emoji: "🐟", tagline: "Save the lil guys" },
  { id: "dr-screw", name: "Dr. Screw", emoji: "🔩", tagline: "Unscrew the chaos" },
  { id: "yarn-match", name: "Yarn Match", emoji: "🧶", tagline: "Untangle for the win" },
  { id: "slim-fit-studio", name: "Slim Fit Studio", emoji: "🔥", tagline: "Makeover madness" },
  { id: "idle-tycoon", name: "Idle Tycoon", emoji: "👷", tagline: "Build empires while afk" },
  { id: "bay-exit-logic", name: "Bay Exit Logic", emoji: "🚗", tagline: "Clear the lot, big galaxy brain" },
];
