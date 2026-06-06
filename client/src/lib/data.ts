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
}

export interface TeamMember {
  id: string;
  name: string;
  avatar: string;
  score: number;
  questsCompleted: number;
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
  { id: "u1", name: "Ammad", avatar: "🧑‍💻", score: 285, questsCompleted: 7 },
  { id: "u2", name: "Priya", avatar: "👩‍🎨", score: 340, questsCompleted: 9 },
  { id: "u3", name: "Marcus", avatar: "🧑‍🏫", score: 195, questsCompleted: 5 },
  { id: "u4", name: "Zara", avatar: "👩‍🔬", score: 420, questsCompleted: 11 },
  { id: "u5", name: "Kai", avatar: "🧑‍🎤", score: 155, questsCompleted: 4 },
  { id: "u6", name: "Olivia", avatar: "👩‍💼", score: 310, questsCompleted: 8 },
  { id: "u7", name: "Jamal", avatar: "🧑‍🚀", score: 260, questsCompleted: 6 },
  { id: "u8", name: "Sofia", avatar: "👩‍🍳", score: 175, questsCompleted: 4 },
];

export const MOCK_TEAMS: Team[] = [
  {
    id: "t1",
    name: "London Legends",
    members: [MOCK_USERS[0], MOCK_USERS[1], MOCK_USERS[2], MOCK_USERS[3]],
    totalScore: 1240,
    rank: 1,
    streak: 5,
  },
  {
    id: "t2",
    name: "Quest Crushers",
    members: [MOCK_USERS[4], MOCK_USERS[5], MOCK_USERS[6], MOCK_USERS[7]],
    totalScore: 900,
    rank: 2,
    streak: 3,
  },
];

export const MOCK_POSTS: CommunityPost[] = [
  {
    id: "p1",
    author: MOCK_USERS[1],
    questTitle: "Wembley Selfie",
    image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=400&h=300&fit=crop",
    caption: "Made it to Wembley with the squad! That arch is massive 🏟️⚽",
    likes: 12,
    comments: 3,
    timestamp: "2h ago",
    tier: "silver",
  },
  {
    id: "p2",
    author: MOCK_USERS[3],
    questTitle: "Street Art Safari",
    image: "https://images.unsplash.com/photo-1499781350541-7783f6c6a0c8?w=400&h=300&fit=crop",
    caption: "Shoreditch never disappoints! Found some incredible murals today 🎨",
    likes: 24,
    comments: 7,
    timestamp: "4h ago",
    tier: "gold",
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
  },
];

// Current user (for demo)
export const CURRENT_USER = MOCK_USERS[0];
export const CURRENT_TEAM = MOCK_TEAMS[0];
